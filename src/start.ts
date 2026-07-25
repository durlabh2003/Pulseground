import { createStart, createMiddleware, createCsrfMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn" && process.env.NODE_ENV === "production",
});

const requestLogger = createMiddleware().server(async ({ next, request }) => {
  console.log(`[Vinxi Server Fn] ${request.method} ${request.url}`);
  const start = Date.now();
  const res = await next();
  const status = (res instanceof Response) ? res.status : "unknown";
  console.log(`[Vinxi Server Fn] Completed in ${Date.now() - start}ms with status ${status}`);
  return res;
});

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error("Vinxi Server Action Error:", error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

export const startInstance = createStart(() => ({
  requestMiddleware: [requestLogger, csrfMiddleware, errorMiddleware],
}));
