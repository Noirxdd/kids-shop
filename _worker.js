// Cloudflare Pages Advanced Mode (_worker.js)
// Работает при обычной загрузке папки/файлов через Direct Upload в панели Cloudflare!

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Проверка пароля администратора: POST /api/auth
    if (url.pathname === "/api/auth") {
      if (request.method !== "POST") {
        return jsonResponse({ error: "Method not allowed" }, 405);
      }
      try {
        const adminPass = env.ADMIN_PASSWORD || "admin123";
        const body = await request.json();
        if (body.password === adminPass) {
          return jsonResponse({ ok: true }, 200);
        }
        return jsonResponse({ ok: false, error: "Неверный пароль" }, 401);
      } catch (err) {
        return jsonResponse({ ok: false, error: err.message }, 400);
      }
    }

    // 2. Получение и сохранение товаров: GET / POST /api/products
    if (url.pathname === "/api/products") {
      if (request.method === "GET") {
        try {
          if (!env.KIDS_SHOP_KV) {
            return jsonResponse({ products: null, source: "no_kv" }, 200);
          }
          const raw = await env.KIDS_SHOP_KV.get("products_catalog");
          if (!raw) {
            return jsonResponse({ products: null, source: "empty" }, 200);
          }
          return jsonResponse({ products: JSON.parse(raw), source: "kv" }, 200);
        } catch (err) {
          return jsonResponse({ error: err.message }, 500);
        }
      }

      if (request.method === "POST") {
        try {
          const adminPass = env.ADMIN_PASSWORD || "admin123";
          const providedPass = request.headers.get("X-Admin-Password") || "";
          if (providedPass !== adminPass) {
            return jsonResponse({ error: "Неверный пароль администратора" }, 401);
          }
          if (!env.KIDS_SHOP_KV) {
            return jsonResponse({
              error: "Не подключено KV хранилище (KIDS_SHOP_KV) в Settings -> Functions"
            }, 500);
          }
          const body = await request.json();
          if (!Array.isArray(body.products)) {
            return jsonResponse({ error: "Некорректный формат данных" }, 400);
          }
          await env.KIDS_SHOP_KV.put("products_catalog", JSON.stringify(body.products));
          return jsonResponse({ ok: true, count: body.products.length }, 200);
        } catch (err) {
          return jsonResponse({ error: err.message }, 500);
        }
      }

      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    // 3. Все остальные запросы — отдаём статику (index.html и т.д.)
    return env.ASSETS.fetch(request);
  }
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
