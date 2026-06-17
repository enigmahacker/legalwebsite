"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Bot, FileUp, Landmark, Loader2, MessageSquarePlus, Send, ShieldCheck, UserRound } from "lucide-react";
import { CSRF_HEADER_NAME } from "@/lib/security/csrf-constants";

export type AssistantMessage = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  createdAt: string;
};

export type AssistantConversation = {
  id: string;
  title: string;
  updatedAt: string;
  messages: AssistantMessage[];
};

type LegalAssistantClientProps = {
  userName: string;
  initialConversations: AssistantConversation[];
};

const jurisdictions = ["India", "Global", "United States", "United Kingdom", "Singapore", "United Arab Emirates"];
const practiceAreas = [
  "Dispute Resolution",
  "Corporate",
  "Private Client",
  "Employment",
  "Intellectual Property",
  "Data Protection"
];

export function LegalAssistantClient({ userName, initialConversations }: LegalAssistantClientProps) {
  const [csrfToken, setCsrfToken] = useState("");
  const [conversations, setConversations] = useState(initialConversations);
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(initialConversations[0]?.id);
  const [messages, setMessages] = useState<AssistantMessage[]>(initialConversations[0]?.messages ?? []);
  const [input, setInput] = useState("");
  const [jurisdiction, setJurisdiction] = useState("India");
  const [practiceArea, setPracticeArea] = useState("Dispute Resolution");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const greeting = useMemo(() => userName.split(" ")[0] || "Counsel", [userName]);

  useEffect(() => {
    let active = true;

    async function loadCsrf(): Promise<void> {
      const response = await fetch("/api/csrf", {
        cache: "no-store",
        credentials: "same-origin"
      });

      if (!response.ok) {
        return;
      }

      const data = (await response.json()) as { token: string };

      if (active) {
        setCsrfToken(data.token);
      }
    }

    void loadCsrf();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending]);

  function selectConversation(conversation: AssistantConversation): void {
    setActiveConversationId(conversation.id);
    setMessages(conversation.messages);
    setError("");
  }

  function startNewConversation(): void {
    setActiveConversationId(undefined);
    setMessages([]);
    setInput("");
    setError("");
  }

  async function submitMessage(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    const message = input.trim();

    if (!message || pending) {
      return;
    }

    setInput("");
    setError("");
    setPending(true);

    const userMessage: AssistantMessage = {
      id: crypto.randomUUID(),
      role: "USER",
      content: message,
      createdAt: new Date().toISOString()
    };
    const assistantMessageId = crypto.randomUUID();
    const assistantMessage: AssistantMessage = {
      id: assistantMessageId,
      role: "ASSISTANT",
      content: "",
      createdAt: new Date().toISOString()
    };

    setMessages((current) => [...current, userMessage, assistantMessage]);

    try {
      const response = await fetch("/api/legal-assistant/stream", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          [CSRF_HEADER_NAME]: csrfToken
        },
        body: JSON.stringify({
          conversationId: activeConversationId,
          message,
          jurisdiction,
          practiceArea
        })
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || "The assistant could not respond.");
      }

      const conversationId = response.headers.get("X-Conversation-Id") || activeConversationId;

      if (conversationId) {
        setActiveConversationId(conversationId);
      }

      if (!response.body) {
        throw new Error("The response stream was empty.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { value, done } = await reader.read();

        if (done) {
          break;
        }

        const chunk = decoder.decode(value, { stream: true });

        setMessages((current) =>
          current.map((item) =>
            item.id === assistantMessageId
              ? {
                  ...item,
                  content: `${item.content}${chunk}`
                }
              : item
          )
        );
      }

      if (conversationId) {
        setConversations((current) => upsertConversation(current, conversationId, message, messages, userMessage));
      }
    } catch (caughtError) {
      const messageText = caughtError instanceof Error ? caughtError.message : "The assistant could not respond.";
      setError(messageText);
      setMessages((current) =>
        current.map((item) =>
          item.id === assistantMessageId
            ? {
                ...item,
                content: "The assistant could not complete this response. Please try again."
              }
            : item
        )
      );
    } finally {
      setPending(false);
    }
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    setUploadMessage("Uploading securely...");
    setError("");

    const formData = new FormData();
    formData.set("file", file);

    try {
      const response = await fetch("/api/uploads", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          [CSRF_HEADER_NAME]: csrfToken
        },
        body: formData
      });

      const body = (await response.json()) as { error?: string; file?: { originalName: string } };

      if (!response.ok || !body.file) {
        throw new Error(body.error || "The upload failed validation.");
      }

      setUploadMessage(`${body.file.originalName} was stored securely.`);
    } catch (caughtError) {
      setUploadMessage("");
      setError(caughtError instanceof Error ? caughtError.message : "The upload failed validation.");
    }
  }

  return (
    <section className="assistant-shell">
      <aside className="assistant-rail" aria-label="Conversation history">
        <div>
          <p className="eyebrow">Client Suite</p>
          <h1>Welcome, {greeting}.</h1>
          <p>Prepare facts, frame risks, and retain matter context with secure AI assistance.</p>
        </div>
        <button type="button" className="rail-new-button" onClick={startNewConversation}>
          <MessageSquarePlus size={18} aria-hidden="true" />
          New matter
        </button>
        <div className="conversation-list">
          {conversations.map((conversation) => (
            <button
              key={conversation.id}
              type="button"
              className={conversation.id === activeConversationId ? "conversation-item active" : "conversation-item"}
              onClick={() => selectConversation(conversation)}
            >
              <span>{conversation.title}</span>
              <time dateTime={conversation.updatedAt}>{new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(conversation.updatedAt))}</time>
            </button>
          ))}
          {conversations.length === 0 ? <p className="muted-copy">No retained conversations yet.</p> : null}
        </div>
      </aside>

      <div className="assistant-main">
        <div className="assistant-toolbar" aria-label="Assistant controls">
          <label>
            <Landmark size={17} aria-hidden="true" />
            <span>Jurisdiction</span>
            <select value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)}>
              {jurisdictions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label>
            <ShieldCheck size={17} aria-hidden="true" />
            <span>Practice</span>
            <select value={practiceArea} onChange={(event) => setPracticeArea(event.target.value)}>
              {practiceAreas.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="upload-control">
            <FileUp size={17} aria-hidden="true" />
            <span>Upload</span>
            <input type="file" accept=".pdf,.docx,.jpg,.jpeg,.png" onChange={handleUpload} disabled={!csrfToken} />
          </label>
        </div>

        {uploadMessage ? <p className="success-banner">{uploadMessage}</p> : null}
        {error ? <p className="error-banner">{error}</p> : null}

        <div className="message-panel" aria-live="polite">
          {messages.length === 0 ? (
            <div className="empty-assistant">
              <Bot size={36} aria-hidden="true" />
              <h2>Start with the facts that matter.</h2>
              <p>
                Ask for an issue map, document checklist, negotiation posture, limitation-risk questions, or a first
                client intake outline.
              </p>
            </div>
          ) : (
            messages.map((message) => (
              <article className={`chat-message ${message.role === "USER" ? "from-user" : "from-assistant"}`} key={message.id}>
                <div className="message-avatar" aria-hidden="true">
                  {message.role === "USER" ? <UserRound size={17} /> : <Bot size={17} />}
                </div>
                <div>
                  <p className="message-role">{message.role === "USER" ? "You" : "Patne Legal Assistant"}</p>
                  <div className="message-content">{message.content || (pending ? <Loader2 className="spin" size={18} /> : null)}</div>
                </div>
              </article>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        <form className="assistant-input" onSubmit={submitMessage}>
          <label className="sr-only" htmlFor="assistant-message">
            Message
          </label>
          <textarea
            id="assistant-message"
            value={input}
            rows={3}
            maxLength={4000}
            placeholder="Describe the matter, documents, deadlines, jurisdiction, and what decision you need to make."
            onChange={(event) => setInput(event.target.value)}
          />
          <button type="submit" className="button button-gold send-button" disabled={pending || !input.trim() || !csrfToken}>
            {pending ? <Loader2 className="spin" size={18} aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
            Send
          </button>
        </form>
      </div>
    </section>
  );
}

function upsertConversation(
  current: AssistantConversation[],
  conversationId: string,
  titleSource: string,
  previousMessages: AssistantMessage[],
  userMessage: AssistantMessage
): AssistantConversation[] {
  const existing = current.find((conversation) => conversation.id === conversationId);

  if (existing) {
    return current.map((conversation) =>
      conversation.id === conversationId
        ? {
            ...conversation,
            messages: [...previousMessages, userMessage],
            updatedAt: new Date().toISOString()
          }
        : conversation
    );
  }

  return [
    {
      id: conversationId,
      title: titleSource.length > 72 ? `${titleSource.slice(0, 69)}...` : titleSource,
      updatedAt: new Date().toISOString(),
      messages: [...previousMessages, userMessage]
    },
    ...current
  ];
}
