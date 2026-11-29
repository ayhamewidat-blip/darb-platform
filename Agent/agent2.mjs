import fs from "node:fs";
import path from "node:path";

// مجلد المشروع (المجلد الأب لمجلد Agent) - الأداة ما بتقرأ إلا منه
const ROOT = path.resolve(import.meta.dirname, "..");

// الأداة الوحيدة: قراءة ملف نصي
function readFile({ path: p }) {
  const full = path.resolve(ROOT, p);
  // حماية: ممنوع الخروج من مجلد المشروع
  if (!full.startsWith(ROOT)) return "ERROR: path is outside the project";
  if (!fs.existsSync(full)) return "ERROR: file not found";
  // نقص الملف عند 3000 حرف حتى لا نملأ ذاكرة النموذج
  return fs.readFileSync(full, "utf8").slice(0, 3000);
}

// أداة ثانية: عرض أسماء الملفات داخل مجلد
function listFiles({ path: p = "." }) {
  const full = path.resolve(ROOT, p);
  // حماية: ممنوع الخروج من مجلد المشروع
  if (!full.startsWith(ROOT)) return "ERROR: path is outside the project";
  if (!fs.existsSync(full)) return "ERROR: folder not found";
  // نخفي node_modules لأنه ضخم
  return fs.readdirSync(full).filter((n) => n !== "node_modules").join("\n");
}

// وصف الأداة للنموذج: اسمها، شو بتعمل، وشو المعطيات اللي بتحتاجها
const tools = [
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read a text file from the project folder",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Relative path, e.g. package.json" },
        },
        required: ["path"],
      },
    },
  },
    {
    type: "function",
    function: {
      name: "list_files",
      description: "List file names inside a project folder",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Relative folder path, e.g. tests" },
        },
        required: ["path"],
      },
    },
  },
];

// المهمة اللي بنعطيها للنموذج
const messages = [
  {
    role: "user",
    content: "Read the file playwright.config.js and tell me which port the tests use.",
  },
];

// الحلقة: بحد أقصى 5 خطوات
for (let step = 1; step <= 5; step++) {
  const res = await fetch("http://localhost:11434/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "llama3.1:8b", messages, tools, stream: false }),
  });
  const msg = (await res.json()).message;
  messages.push(msg); // نحفظ رد النموذج في المحادثة

  // إذا ما طلب أي أداة، معناها هذا الجواب النهائي
  if (!msg.tool_calls?.length) {
    console.log("\nFINAL ANSWER:\n" + msg.content);
    break;
  }

  // إذا طلب أداة: ننفّذها ونرجّع النتيجة له
  for (const call of msg.tool_calls) {
    const { name, arguments: args } = call.function;
    console.log(`STEP ${step}: model wants ${name}(${JSON.stringify(args)})`);
    const result = name === "read_file" ? readFile(args) : "ERROR: unknown tool";
    messages.push({ role: "tool", tool_name: name, content: result });
  }
}