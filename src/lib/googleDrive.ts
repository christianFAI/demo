import { OAuth2Client } from "google-auth-library";
import { env } from "../env";

const DOCX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

async function getAccessToken(): Promise<string> {
  const client = new OAuth2Client(env.GOOGLE_OAUTH_CLIENT_ID, env.GOOGLE_OAUTH_CLIENT_SECRET);
  client.setCredentials({ refresh_token: env.GOOGLE_OAUTH_REFRESH_TOKEN });

  const { token } = await client.getAccessToken();
  if (!token) {
    throw new Error("Failed to obtain a Google access token from the stored refresh token");
  }

  return token;
}

export interface UploadedFile {
  id: string;
  webViewLink?: string;
}

export async function uploadDocx(buffer: Buffer, filename: string): Promise<UploadedFile> {
  const accessToken = await getAccessToken();

  const boundary = "docx_upload_boundary";
  const metadata: Record<string, unknown> = { name: filename, mimeType: DOCX_MIME_TYPE };
  if (env.GOOGLE_DRIVE_FOLDER_ID) {
    metadata.parents = [env.GOOGLE_DRIVE_FOLDER_ID];
  }

  const bodyParts = [
    `--${boundary}\r\n`,
    "Content-Type: application/json; charset=UTF-8\r\n\r\n",
    `${JSON.stringify(metadata)}\r\n`,
    `--${boundary}\r\n`,
    `Content-Type: ${DOCX_MIME_TYPE}\r\n\r\n`,
  ];

  const body = Buffer.concat([
    Buffer.from(bodyParts.join(""), "utf-8"),
    buffer,
    Buffer.from(`\r\n--${boundary}--`, "utf-8"),
  ]);

  const response = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!response.ok) {
    const responseBody = await response.text();
    throw new Error(`Google Drive upload failed with status ${response.status}: ${responseBody}`);
  }

  const data = (await response.json()) as { id: string; webViewLink?: string };
  return data;
}
