import index from "./index.html";

const server = Bun.serve({
  hostname: "localhost",
  port: Number(process.env.PORT ?? 3000),
  routes: { "/": index },
  development: true,
});

console.log(`verse-type running at ${server.url}`);
