const server = Bun.serve({
  port: 0,
  async fetch(request: Request) {
    await Bun.sleep(1);
    server.stop();
    return Response.json({path: request.url.slice(server.url.length - 1), ready: true});
  },
});
console.log(server.url);
