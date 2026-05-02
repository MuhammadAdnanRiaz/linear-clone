import Pusher from "pusher";

declare global {
  // eslint-disable-next-line no-var
  var __pusherServer: Pusher | undefined;
}

export const pusherServer =
  globalThis.__pusherServer ??
  new Pusher({
    appId: process.env.PUSHER_APP_ID!,
    key: process.env.PUSHER_KEY!,
    secret: process.env.PUSHER_SECRET!,
    cluster: process.env.PUSHER_CLUSTER!,
    useTLS: true,
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__pusherServer = pusherServer;
}

export function teamChannel(teamId: string) {
  return `private-team-${teamId}`;
}
