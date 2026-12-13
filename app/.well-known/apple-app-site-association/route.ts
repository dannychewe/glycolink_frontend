const bundleIdentifier = process.env.IOS_BUNDLE_IDENTIFIER || "com.najehealth.app";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function GET() {
  const teamIdentifier = process.env.IOS_APPLE_TEAM_ID;

  if (!teamIdentifier) {
    return Response.json(
      { error: "IOS_APPLE_TEAM_ID is required to serve Apple App Site Association." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  return Response.json(
    {
      applinks: {
        details: [
          {
            appIDs: [`${teamIdentifier}.${bundleIdentifier}`],
            components: [
              { "/": "/reset-password" },
              { "/": "/verify-email" },
              { "/": "/login" },
            ],
          },
        ],
      },
    },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
