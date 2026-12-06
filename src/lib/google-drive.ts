export interface DriveUploadResult {
  fileId: string;
  fileName: string;
  webViewLink: string;
  folderId: string;
  mimeType: string;
  sizeBytes: number;
}

export function isGoogleDriveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_DRIVE_CLIENT_ID &&
      process.env.GOOGLE_DRIVE_CLIENT_SECRET &&
      process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
  );
}

async function getAccessToken(): Promise<string> {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error("Google Drive OAuth credentials are missing in environment variables.");
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });

  const data = (await response.json()) as { access_token?: string; error?: string; error_description?: string };
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "Failed to refresh Google Drive access token.");
  }

  return data.access_token;
}

async function isFolderAccessible(accessToken: string, folderId: string): Promise<boolean> {
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=id,mimeType,trashed`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );
  if (!response.ok) return false;
  const data = (await response.json()) as { mimeType?: string; trashed?: boolean };
  return data.mimeType === "application/vnd.google-apps.folder" && !data.trashed;
}

async function findOrCreateAppFolder(accessToken: string, folderName: string): Promise<string> {
  const query = `name='${folderName.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const searchResponse = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&pageSize=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );

  if (searchResponse.ok) {
    const searchData = (await searchResponse.json()) as { files?: Array<{ id: string; name: string }> };
    if (searchData.files?.[0]?.id) {
      return searchData.files[0].id;
    }
  }

  const createResponse = await fetch("https://www.googleapis.com/drive/v3/files?fields=id,name", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: "application/vnd.google-apps.folder",
    }),
    cache: "no-store",
  });

  const created = (await createResponse.json()) as { id?: string; error?: { message?: string } };
  if (!createResponse.ok || !created.id) {
    throw new Error(created.error?.message || "Failed to create CV folder in Google Drive.");
  }
  return created.id;
}

let cachedFolderId: string | null = null;

export async function resolveDriveFolderId(accessToken?: string): Promise<string> {
  if (cachedFolderId) {
    return cachedFolderId;
  }

  const token = accessToken || (await getAccessToken());
  const configuredFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  if (configuredFolderId && (await isFolderAccessible(token, configuredFolderId))) {
    cachedFolderId = configuredFolderId;
    return configuredFolderId;
  }

  const fallbackName = process.env.GOOGLE_DRIVE_FALLBACK_FOLDER_NAME?.trim() || "HR-Portal-CVs";
  const resolved = await findOrCreateAppFolder(token, fallbackName);
  cachedFolderId = resolved;
  return resolved;
}

export async function uploadCvToDrive(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<DriveUploadResult> {
  const accessToken = await getAccessToken();
  const folderId = await resolveDriveFolderId(accessToken);

  const boundary = `hr_portal_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadata = JSON.stringify({
    name: params.fileName,
    parents: [folderId],
  });

  const preamble = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`,
    "utf8",
  );
  const epilogue = Buffer.from(`\r\n--${boundary}--`, "utf8");
  const multipartBody = Buffer.concat([preamble, params.buffer, epilogue]);

  const uploadResponse = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,mimeType,size",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": String(multipartBody.length),
      },
      body: multipartBody,
      cache: "no-store",
    },
  );

  const uploaded = (await uploadResponse.json()) as {
    id?: string;
    name?: string;
    webViewLink?: string;
    mimeType?: string;
    size?: string;
    error?: { message?: string };
  };

  if (!uploadResponse.ok || !uploaded.id) {
    throw new Error(uploaded.error?.message || "Failed to upload CV to Google Drive.");
  }

  return {
    fileId: uploaded.id,
    fileName: uploaded.name || params.fileName,
    webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
    folderId,
    mimeType: uploaded.mimeType || params.mimeType,
    sizeBytes: uploaded.size ? Number(uploaded.size) : params.buffer.length,
  };
}

export async function downloadCvFromDrive(fileId: string): Promise<{ buffer: Buffer; mimeType: string }> {
  const accessToken = await getAccessToken();
  const metaResponse = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,mimeType`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );
  const meta = (await metaResponse.json()) as { mimeType?: string; error?: { message?: string } };
  if (!metaResponse.ok) {
    throw new Error(meta.error?.message || "Failed to fetch CV metadata from Google Drive.");
  }

  const fileResponse = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );
  if (!fileResponse.ok) {
    throw new Error("Failed to download CV content from Google Drive.");
  }

  const arrayBuffer = await fileResponse.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    mimeType: meta.mimeType || "application/pdf",
  };
}

export async function checkDriveHealth(): Promise<{ ok: boolean; folderId?: string; error?: string }> {
  if (!isGoogleDriveConfigured()) {
    return { ok: false, error: "Google Drive OAuth environment variables not set." };
  }
  try {
    const folderId = await resolveDriveFolderId();
    return { ok: true, folderId };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Google Drive check failed" };
  }
}

