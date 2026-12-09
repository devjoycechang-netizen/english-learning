
const API_URL = "https://english-learning-ai.dev-joycechang.workers.dev/";
const STORAGE_KEY = "englishLearningConversation";

const chatMessages = document.getElementById("chatMessages");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const chatStatus = document.getElementById("chatStatus");
const clearChatButton = document.getElementById("clearChatButton");
const modeSelect = document.getElementById("learningMode");

let conversationHistory = [];

const welcomeMessage =
    "Hello! Nice to meet you!\nI'm your English teacher.\n今天想練習什麼英文呢？";

const SECTION_DEFINITIONS = [
    {
        key: "Original",
        title: "📝 Original｜你的原句",
        aliases: ["original", "your original sentence", "your sentence"]
    },
    {
        key: "Correction",
        title: "✅ Correction｜正確修正",
        aliases: ["correction", "corrected sentence", "corrected version", "correct version"]
    },
    {
        key: "Explanation",
        title: "💡 Explanation｜中文解釋",
        aliases: ["explanation", "grammar explanation", "why"]
    },
    {
        key: "Natural Expression",
        title: "🌟 Natural Expression｜更自然的說法",
        aliases: ["natural expression", "more natural expression", "natural way to say it"]
    },
    {
        key: "Feedback",
        title: "👏 Feedback｜老師回饋",
        aliases: ["feedback", "teacher feedback", "comment"]
    },
    {
        key: "New Vocabulary",
        title: "📚 New Vocabulary｜新單字",
        aliases: ["new vocabulary", "vocabulary", "new vocabulary / phrase", "new word", "new phrase", "word of the day"]
    },
    {
        key: "Example",
        title: "✏️ Example｜例句",
        aliases: ["example", "examples", "sample sentence"]
    },
    {
        key: "Next Question",
        title: "❓ Next Question｜下一題",
        aliases: ["next question", "follow-up question", "question"]
    },
    {
        key: "Useful Phrase",
        title: "💬 Useful Phrase｜實用片語",
        aliases: ["useful phrase", "useful expression", "useful phrases"]
    },
    {
        key: "Tips",
        title: "💡 Tips｜學習提示",
        aliases: ["tips", "learning tip", "tip"]
    }
];

const SECTION_ALIAS_MAP = new Map();

SECTION_DEFINITIONS.forEach(section => {
    section.aliases.forEach(alias => {
        SECTION_ALIAS_MAP.set(normalizeHeadingText(alias), section);
    });
});

function normalizeHeadingText(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/[｜|：:]/g, " ")
        .replace(/[^\p{L}\p{N}\s/]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function loadConversation() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (!saved) return [];

        const parsed = JSON.parse(saved);

        if (!Array.isArray(parsed)) return [];

        return parsed
            .filter(item =>
                item &&
                ["user", "assistant"].includes(item.role) &&
                typeof item.content === "string"
            )
            .slice(-10);

    } catch (error) {
        console.error("讀取對話紀錄失敗：", error);
        return [];
    }
}

function saveConversation() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(conversationHistory)
        );
    } catch (error) {
        console.error("儲存對話紀錄失敗：", error);
    }
}

function cleanMarkdown(value) {
    return String(value || "")
        .replace(/\r\n?/g, "\n")
        .replace(/[ \t]*\\+[ \t]*(?=\n|$)/g, "\n")
        .replace(/\\([*_#`])/g, "$1")
        .replace(/[ \t]*\\+[ \t]*$/gm, "")
        .trim();
}

function renderInlineMarkdown(container, value) {
    const text = String(value || "");

    const pattern =
        /(\*\*[\s\S]+?\*\*|__[\s\S]+?__|\*[^*\n]+?\*|_[^_\n]+?_|`[^`\n]+`)/g;

    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {
        if (match.index > lastIndex) {
            container.appendChild(
                document.createTextNode(
                    text.slice(lastIndex, match.index)
                )
            );
        }

        const token = match[0];
        let element;
        let inner;

        if (token.startsWith("**") || token.startsWith("__")) {
            element = document.createElement("strong");
            inner = token.slice(2, -2);

        } else if (token.startsWith("`")) {
            element = document.createElement("code");
            inner = token.slice(1, -1);

        } else {
            element = document.createElement("em");
            inner = token.slice(1, -1).trim();
        }

        element.textContent = inner;
        container.appendChild(element);

        lastIndex = pattern.lastIndex;
    }

    if (lastIndex < text.length) {
        container.appendChild(
            document.createTextNode(text.slice(lastIndex))
        );
    }
}

function renderFormattedText(container, value) {
    const lines = cleanMarkdown(value).split("\n");

    let paragraph = null;
    let list = null;

    function closeParagraph() {
        paragraph = null;
    }

    function closeList() {
        list = null;
    }

    lines.forEach(rawLine => {
        const line = rawLine.trim();

        if (!line) {
            closeParagraph();
            closeList();
            return;
        }

        if (/^[-*_]{3,}$/.test(line)) {
            closeParagraph();
            closeList();

            container.appendChild(
                document.createElement("hr")
            );

            return;
        }

        const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
        const numberedMatch = line.match(/^\d+[.)]\s+(.+)$/);

        if (bulletMatch || numberedMatch) {
            closeParagraph();

            if (!list) {
                list = document.createElement(
                    numberedMatch ? "ol" : "ul"
                );

                container.appendChild(list);
            }

            const item = document.createElement("li");

            renderInlineMarkdown(
                item,
                (bulletMatch || numberedMatch)[1]
            );

            list.appendChild(item);
            return;
        }

        closeList();

        if (!paragraph) {
            paragraph = document.createElement("p");
            container.appendChild(paragraph);

        } else {
            paragraph.appendChild(
                document.createElement("br")
            );
        }

        renderInlineMarkdown(paragraph, line);
    });
}

function parseSectionHeading(rawLine) {
    let line = String(rawLine || "").trim();

    if (!line) return null;

    line = line
        .replace(/^#{1,6}\s*/, "")
        .replace(/^\s*(?:[-*•]\s*)?/, "")
        .replace(/^\*{1,3}\s*/, "")
        .replace(/\s*\*{1,3}\s*$/, "")
        .trim();

    line = line
        .replace(/^[^\p{L}\p{N}]+/u, "")
        .trim();

    const knownNames = [
        "Natural Expression",
        "New Vocabulary / Phrase",
        "New Vocabulary",
        "Useful Phrase",
        "Next Question",
        "Follow-up Question",
        "Original",
        "Correction",
        "Explanation",
        "Feedback",
        "Vocabulary",
        "Example",
        "Examples",
        "Tips",
        "Question"
    ];

    for (const name of knownNames) {
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        const regex = new RegExp(
            "^" + escaped + "(?=$|[\\s｜|:：])",
            "i"
        );

        const match = line.match(regex);

        if (!match) continue;

        const definition = SECTION_ALIAS_MAP.get(
            normalizeHeadingText(name)
        );

        if (!definition) continue;

        let rest = line.slice(match[0].length).trim();

        rest = rest
            .replace(/^(?:[｜|]\s*[^:：]*?)?(?:\s*[:：]\s*)?/, "")
            .trim();

        rest = rest
            .replace(/^\*+|\*+$/g, "")
            .trim();

        return {
            section: definition,
            inlineContent: rest
        };
    }

    return null;
}

function removeRepeatedSectionLabel(sectionKey, content) {
    const repeatedLabels = {
        "Original": ["你的原句", "原句"],
        "Correction": ["正確修正", "修正後的句子"],
        "Explanation": ["中文解釋", "文法解釋"],
        "Natural Expression": ["更自然的說法", "自然說法"],
        "Feedback": ["老師回饋", "回饋"],
        "New Vocabulary": ["新單字", "單字"],
        "Example": ["例句"],
        "Next Question": ["下一題", "下一個問題"],
        "Useful Phrase": ["實用片語", "片語"],
        "Tips": ["學習提示", "提示"]
    };

    const labels = repeatedLabels[sectionKey] || [];

    return String(content || "")
        .split("\n")
        .filter(line => {
            const cleaned = line.trim().replace(/^[:：]+|[:：]+$/g, "");
            return !labels.includes(cleaned);
        })
        .join("\n")
        .trim();
}

function createSectionCard(title, content, className = "") {
    const card = document.createElement("section");

    card.className =
        `learning-section ${className}`.trim();

    const heading = document.createElement("div");
    heading.className = "learning-section-title";
    heading.textContent = title;

    const body = document.createElement("div");
    body.className = "learning-section-content";

    if (content && content.trim()) {
        renderFormattedText(body, content.trim());
    }

    card.appendChild(heading);
    card.appendChild(body);

    return card;
}

function renderAssistantContent(container, rawContent) {
    const content = cleanMarkdown(rawContent);

    if (!content) return;

    const lines = content.split("\n");

    const sections = [];
    let currentSection = null;
    let introduction = [];

    lines.forEach(line => {
        const parsed = parseSectionHeading(line);

        if (parsed) {
            currentSection = {
                definition: parsed.section,
                content: []
            };

            if (parsed.inlineContent) {
                currentSection.content.push(parsed.inlineContent);
            }

            sections.push(currentSection);
            return;
        }

        if (currentSection) {
            currentSection.content.push(line);
        } else {
            introduction.push(line);
        }
    });

    if (sections.length === 0) {
        renderFormattedText(container, content);
        return;
    }

    const introText = introduction.join("\n").trim();

    if (introText) {
        const intro = document.createElement("div");
        intro.className = "assistant-introduction";

        renderFormattedText(intro, introText);
        container.appendChild(intro);
    }

    sections.forEach(section => {
        const definition = section.definition;

        const body = removeRepeatedSectionLabel(
            definition.key,
            section.content.join("\n")
        );

        if (!body) return;

        const className =
            `section-${definition.key.toLowerCase().replace(/\s+/g, "-")}`;

        container.appendChild(
            createSectionCard(
                definition.title,
                body,
                className
            )
        );
    });
}

function addMessage(role, content) {
    const message = document.createElement("div");

    message.className = `message ${role}`;

    const label = document.createElement("div");
    label.className = "message-label";
    label.textContent =
        role === "user" ? "👤 我" : "🤖 AI 老師";

    const messageContent = document.createElement("div");
    messageContent.className = "message-content";

    if (role === "assistant") {
        renderAssistantContent(messageContent, content);
    } else {
        messageContent.textContent = content;
    }

    message.appendChild(label);
    message.appendChild(messageContent);

    chatMessages.appendChild(message);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    return message;
}

function renderConversation() {
    chatMessages.innerHTML = "";

    if (conversationHistory.length === 0) {
        addMessage("assistant", welcomeMessage);
        return;
    }

    conversationHistory.forEach(item => {
        addMessage(item.role, item.content);
    });
}

async function sendMessage() {
    const message = messageInput.value.trim();

    if (!message || sendButton.disabled) return;

    const mode = modeSelect
        ? modeSelect.value
        : "free";

    const requestHistory =
        conversationHistory.slice(-10);

    addMessage("user", message);

    messageInput.value = "";
    sendButton.disabled = true;

    chatStatus.textContent =
        "🤖 AI 老師正在思考中...";

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message,
                mode,
                history: requestHistory
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (!data.reply || typeof data.reply !== "string") {
            throw new Error("AI 沒有回傳有效內容");
        }

        conversationHistory.push(
            { role: "user", content: message },
            { role: "assistant", content: data.reply }
        );

        conversationHistory =
            conversationHistory.slice(-10);

        saveConversation();

        addMessage("assistant", data.reply);

        chatStatus.textContent =
            mode === "guided"
                ? "引導式學習已完成回覆，可以回答老師的下一題！"
                : "自由聊天已完成回覆，可以繼續和老師聊天！";

    } catch (error) {
        console.error("傳送訊息失敗：", error);

        const lastMessage = chatMessages.lastElementChild;

        if (
            lastMessage &&
            lastMessage.classList.contains("user")
        ) {
            lastMessage.remove();
        }

        messageInput.value = message;
        chatStatus.textContent = "發生錯誤，請稍後再試。";

    } finally {
        sendButton.disabled = false;
        messageInput.focus();
    }
}

function clearConversation() {
    const confirmed = confirm(
        "確定要清空所有對話紀錄嗎？"
    );

    if (!confirmed) return;

    conversationHistory = [];

    localStorage.removeItem(STORAGE_KEY);

    renderConversation();

    chatStatus.textContent = "已開始新的對話！";
}

sendButton.addEventListener("click", sendMessage);

messageInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.ctrlKey) {
        sendMessage();
    }
});

if (clearChatButton) {
    clearChatButton.addEventListener(
        "click",
        clearConversation
    );
}

conversationHistory = loadConversation();
renderConversation();
