import PusherJs from "pusher-js";

declare global {
  // eslint-disable-next-line no-var
  var __pusherClient: PusherJs | undefined;
}

function createPusherClient() {
  return new PusherJs(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
    cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
    channelAuthorization: {
      endpoint: "/api/pusher/auth",
      transport: "ajax",
    },
  });
}

export const pusherClient =
  globalThis.__pusherClient ?? createPusherClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__pusherClient = pusherClient;
}
