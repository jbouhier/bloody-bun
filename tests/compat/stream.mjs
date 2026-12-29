const source = new ReadableStream({
  start(controller) {
    for (const chunk of [[65, 226], [130, 172], [66]]) controller.enqueue(new Uint8Array(chunk));
    controller.close();
  },
});
const response = new Response(source);
console.log(await response.text(), response.bodyUsed);
