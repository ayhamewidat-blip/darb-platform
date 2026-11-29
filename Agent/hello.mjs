// إرسال سؤال بسيط إلى Ollama عبر الـ API وطباعة الرد
const res = await fetch("http://localhost:11434/api/chat", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    model: "llama3.1:8b",
    // الرسالة اللي بنرسلها للنموذج
    messages: [{ role: "user", content: "Say hello in one short sentence." }],
    // نريد الرد كاملًا مرة واحدة بدل كلمة كلمة
    stream: false,
  }),
});

const data = await res.json();
// نص الرد موجود داخل message.content
console.log(data.message.content);