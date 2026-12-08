
const API_URL = "https://english-learning-ai.dev-joycechang.workers.dev/";

const chatMessages = document.getElementById("chatMessages");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const learningMode = document.getElementById("learningMode");
const chatStatus = document.getElementById("chatStatus");

let conversationHistory = [];
let isSending = false;

// 建立聊天訊息
function addMessage(role, content) {
    const message = document.createElement("div");
    message.className = `message ${role}`;

    const label = document.createElement("div");
    label.className = "message-label";
    label.textContent = role === "user" ? "🙋 我" : "🤖 AI 老師";

    const text = document.createElement("div");
    text.className = "message-content";
    text.textContent = content;

    message.appendChild(label);
    message.appendChild(text);

    chatMessages.appendChild(message);

    chatMessages.scrollTop = chatMessages.scrollHeight;

    return text;
}

// 傳送訊息給 AI
async function sendMessage() {
    const message = messageInput.value.trim();

    if (!message || isSending) {
        return;
    }

    isSending = true;
    sendButton.disabled = true;
    sendButton.textContent = "傳送中...";
    chatStatus.textContent = "🤖 AI 老師正在思考中...";

    addMessage("user", message);

    messageInput.value = "";

    const history = [...conversationHistory];

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: message,
                mode: learningMode.value,
                history: history
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.details || data.error || "AI 回覆失敗");
        }

        if (!data.reply) {
            throw new Error("AI 沒有回傳內容");
        }

        addMessage("assistant", data.reply);

        conversationHistory.push(
            {
                role: "user",
                content: message
            },
            {
                role: "assistant",
                content: data.reply
            }
        );

        // 只保留最近 10 則訊息
        conversationHistory = conversationHistory.slice(-10);

        chatStatus.textContent = "";

    } catch (error) {
        console.error("AI Error:", error);

        chatStatus.textContent = "⚠️ " + error.message;

        messageInput.value = message;

    } finally {
        isSending = false;
        sendButton.disabled = false;
        sendButton.textContent = "送出";
        messageInput.focus();
    }
}

// 點擊送出
sendButton.addEventListener("click", sendMessage);

// 按 Ctrl + Enter 傳送
messageInput.addEventListener("keydown", function(event) {
    if (event.key === "Enter" && event.ctrlKey) {
        event.preventDefault();
        sendMessage();
    }
});

console.log("AI English Teacher ready.");
