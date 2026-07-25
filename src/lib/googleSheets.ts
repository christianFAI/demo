import { OAuth2Client } from "google-auth-library";
import { env } from "../env";

const SHEET_RANGE = "Sheet1!A:C";

async function getAccessToken(): Promise<string> {
  const client = new OAuth2Client(env.GOOGLE_OAUTH_CLIENT_ID, env.GOOGLE_OAUTH_CLIENT_SECRET);
  client.setCredentials({ refresh_token: env.GOOGLE_OAUTH_REFRESH_TOKEN });

  const { token } = await client.getAccessToken();
  if (!token) {
    throw new Error("Failed to obtain a Google access token from the stored refresh token");
  }

  return token;
}

export async function appendRow(values: string[]): Promise<void> {
  const accessToken = await getAccessToken();

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${env.GOOGLE_SHEETS_SPREADSHEET_ID}/values/${encodeURIComponent(
    SHEET_RANGE
  )}:append?valueInputOption=USER_ENTERED`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ values: [values] }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Google Sheets append failed with status ${response.status}: ${body}`);
  }
}
