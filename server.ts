import index from "./index.html";

const server = Bun.serve({
  hostname: "localhost",
  port: Number(process.env.PORT ?? 3000),
  routes: {
    "/": index,
    "/bible/:translation/:file": async ({ params }) => {
      const file = Bun.file(`${import.meta.dir}/public/bible/${params.translation}/${params.file}`);
      return (await file.exists()) ? new Response(file) : new Response("Not found", { status: 404 });
    },
  },
  development: true,
});

console.log(`verse-type running at ${server.url}`);
