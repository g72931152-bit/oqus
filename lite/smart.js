/* Искра: маленькая нейросеть в браузере (библиотека wllama + открытые модели Qwen, лицензия Apache 2.0). */
const LIB = "https://cdn.jsdelivr.net/npm/@wllama/wllama@3.8.1/esm/";
const MODELS = {
  mini: "https://huggingface.co/bartowski/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/Qwen2.5-0.5B-Instruct-Q4_K_M.gguf",
  plus: "https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B-Q4_K_M.gguf"
};
const SYSTEM = "Ты Искра, помощник. Отвечай по-русски, коротко и по делу. Если дана справка, опирайся только на неё. Если не знаешь ответа, так и скажи.";
let wllama = null;

/* Берём из памяти устройства, а если нет — скачиваем и сохраняем */
async function cached(url, cacheName, onProgress) {
  const cache = await caches.open(cacheName);
  let hit = await cache.match(url);
  if (!hit) {
    const res = await fetch(url);
    if (!res.ok) throw new Error("ошибка загрузки " + res.status);
    const size = Number(res.headers.get("content-length")) || 0;
    let done = 0;
    const counter = new TransformStream({
      transform(chunk, out) {
        done += chunk.byteLength;
        if (onProgress) onProgress(done, size);
        out.enqueue(chunk);
      }
    });
    const type = res.headers.get("content-type") || "application/octet-stream";
    await cache.put(url, new Response(res.body.pipeThrough(counter), { headers: { "content-type": type } }));
    hit = await cache.match(url);
  }
  return hit.blob();
}

async function load(source, status) {
  if (wllama) { await wllama.exit(); wllama = null; }
  if (navigator.storage && navigator.storage.persist) await navigator.storage.persist().catch(() => {});

  status("Загружаю движок…");
  const { Wllama } = await import(LIB + "index.js");
  const wasmUrl = LIB + "wasm/wllama.wasm";
  const wasm = await cached(wasmUrl, "iskra-lib-v1");

  let model = source;
  if (typeof source === "string") {
    let last = 0;
    model = await cached(MODELS[source], "iskra-model", (done, size) => {
      if (Date.now() - last < 300) return;
      last = Date.now();
      status("Скачиваю модель: " + Math.round(done / 1e6) + " МБ" + (size ? " из " + Math.round(size / 1e6) : "") + ". Не закрывайте страницу.");
    });
  }

  status("Запускаю модель, это может занять пару минут…");
  const start = async (path) => {
    const w = new Wllama({ default: path });
    try { w.setCompat("default", "firefox_safari"); } catch (e) { /* режим для старых браузеров недоступен */ }
    await w.loadModel([model], { n_ctx: 2048, n_gpu_layers: 0, jinja: true });
    return w;
  };
  try {
    /* Движок из сохранённой копии: так он запускается и без интернета */
    wllama = await start(URL.createObjectURL(new Blob([wasm], { type: "application/wasm" })));
  } catch (e) {
    console.warn(e);
    wllama = await start(wasmUrl);
  }
}

const clean = (t) => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim();

async function ask(question, context, history, onText) {
  const content = context ? "Справка: " + context + "\n\nОтветь на вопрос по этой справке. Вопрос: " + question : question;
  const stream = await wllama.createChatCompletion({
    messages: [{ role: "system", content: SYSTEM }, ...(context ? [] : history), { role: "user", content }],
    max_tokens: 300,
    temperature: 0.3,
    top_p: 0.9,
    repeat_penalty: 1.1,
    stream: true
  });
  let text = "";
  for await (const chunk of stream) {
    text += chunk.choices?.[0]?.delta?.content ?? "";
    if (clean(text)) onText(clean(text));
  }
  return clean(text);
}

async function remove() {
  await caches.delete("iskra-model");
}

window.IskraSmart = { load, ask, remove };
