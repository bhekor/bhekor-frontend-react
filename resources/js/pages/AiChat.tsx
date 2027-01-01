import { screen, viewValues, scopeRef, each, Dynamic } from "@/model";
import { cn as cx } from "@/lib/utils";
import ProviderModel, { type ModelOption } from "@/components/ai/ProviderModel";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/controls";
import AppLayout from "@/layouts/Administration";
import { adminUrl } from "@/lib/admin-url";
import { ApiClientError, readXsrfToken } from "@/lib/api";
import { Head } from "@inertiajs/react";

import {
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  CodeXml,
  Download,
  Ellipsis,
  Info,
  LayoutGrid,
  MessageSquareMore,
  Palette,
  PanelLeft,
  PanelRight,
  Plus,
  Search,
  SendHorizontal,
  Share,
  Smartphone,
  Sparkles,
  Star,
  Type,
  Zap,
} from "lucide-react";
import { derived, afterRender, field } from "@/model";
import "./AiChat.css";

const AiChat = screen(function AiChatController(ctx) {
  const props = ctx.inputs<{ configured: boolean; models: ModelOption[]; canConfigure?: boolean }>();
  type Message = { role: "user" | "assistant"; content: string; at: Date };
  function newThread() {
    return {
      id: crypto.randomUUID?.(),
      selection: "",
      messages: [] as Message[],
      created: new Date(),
      starred: false,
      draft: "",
      error: "",
    };
  }
  const threads = field<ReturnType<typeof newThread>[]>([]);
  const chat = field(newThread());
  const selected = derived(
    () => props.models.find((option) => option.id === chat.value.selection) ?? props.models[0],
  );
  const pending = field(false);
  const search = field("");
  const panel = field<"history" | "details">();
  const input = field<HTMLTextAreaElement>();
  const feed = field<HTMLElement>();
  const copied = field(false);
  const prompts = [
    "Draft a welcome post for my website",
    "Suggest a homepage layout",
    "Plan a month of blog topics",
  ];
  const actions = [
    [Palette, "Change colors", "Suggest a new color palette for my website."],
    [Type, "Update typography", "Recommend typography for my website."],
    [LayoutGrid, "Create a section", "Write HTML and CSS for a new website section."],
    [Smartphone, "Make it responsive", "Help me make my website responsive."],
  ] as const;
  const capabilities = [
    "Suggest theme and design changes",
    "Help build or edit templates",
    "Write and improve code (HTML, CSS, JS)",
    "Plan new features and functionality",
    "Troubleshoot and optimize your site",
  ];
  const time = (date: Date) => date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const day = (date: Date) =>
    date.toDateString() === new Date().toDateString() ? "Today" : date.toLocaleDateString();
  const title = (thread: ReturnType<typeof newThread>) =>
    thread.messages[0]?.content.split("\n")[0].slice(0, 80) || "New conversation";
  const groups = derived(() => {
    const result = new Map<string, typeof threads.value>();
    for (const item of threads.value) {
      if (!item.messages.some((m) => m.content.toLowerCase().includes(search.value.trim().toLowerCase())))
        continue;
      const label = item.starred ? "Starred" : day(item.created);
      if (!result.has(label)) result.set(label, []);
      result.get(label)?.push(item);
    }
    return result;
  });
  function select(thread = newThread()) {
    chat.value = thread;
    panel.value = undefined;
    copied.value = false;
    search.value = "";
    void scrollDown();
    input.value?.focus();
  }
  function suggest(text: string) {
    chat.value.draft = text;
    panel.value = undefined;
    input.value?.focus();
  }
  const transcript = derived(() =>
    chat.value.messages.map((m) => (m.role === "user" ? "You" : "Branble AI") + ": " + m.content).join("\n\n"),
  );
  async function copyChat() {
    try {
      await navigator.clipboard.writeText(transcript.value);
      copied.value = true;
      setTimeout(() => (copied.value = false), 2000);
    } catch {
      chat.value.error = "Unable to copy. Download the conversation instead.";
    }
  }
  function download(text: string, name: string) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  async function scrollDown() {
    await afterRender();
    if (feed.value) feed.value.scrollTop = feed.value.scrollHeight;
  }
  async function send() {
    const thread = chat.value;
    const content = thread.draft.trim();
    if (!props.configured || !content || pending.value) return;
    if (!thread.messages.length) {
      thread.created = new Date();
      threads.value.unshift(thread);
    }
    thread.messages.push({ role: "user", content, at: new Date() });
    thread.draft = "";
    pending.value = true;
    thread.error = "";
    await scrollDown();
    try {
      const context = thread.messages
        .slice(-11)
        .map(({ role, content }) => ({ role, content: Array.from(content).slice(0, 4000).join("") }));
      const response = await fetch(adminUrl("/ai-chat"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-XSRF-TOKEN": readXsrfToken() ?? "",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
          messages: context,
          conversation_id: thread.id,
          selection: thread.selection || null,
          stream: true,
        }),
      });
      if (!response.ok)
        throw new ApiClientError(response.status, { code: "AI_UNAVAILABLE", message: "Could not get a reply." });
      thread.messages.push({ role: "assistant", content: "", at: new Date() });
      const answer = thread.messages[thread.messages.length - 1];
      if (response.headers.get("content-type")?.includes("application/x-ndjson") && response.body) {
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = "";
        let complete = false;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const lines = (buffer + value).split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const event = JSON.parse(line);
            if (event.status) {
              if (!event.reply) throw new ApiClientError(502, { code: "AI_UNAVAILABLE", message: event.status });
              answer.content = event.reply;
              complete = true;
            } else answer.content += event.delta;
          }
          await scrollDown();
        }
        if (!complete) throw new Error("Interrupted");
      } else answer.content = (await response.json()).data.reply;
    } catch (e) {
      if (thread.messages.at(-1)?.role === "assistant") thread.messages.pop();
      thread.messages.pop();
      if (!thread.messages.length) threads.value = threads.value.filter((t) => t !== thread);
      thread.draft = content;
      thread.error =
        e instanceof ApiClientError && e.status === 429
          ? "Please wait a minute before sending again."
          : e instanceof ApiClientError
            ? e.message
            : "Could not get a reply. Please try again.";
    } finally {
      pending.value = false;
      await scrollDown();
      input.value?.focus();
    }
  }
  const bindings = {
    props,
    threads,
    chat,
    selected,
    pending,
    search,
    panel,
    input,
    feed,
    copied,
    prompts,
    actions,
    capabilities,
    time,
    day,
    title,
    groups,
    transcript,
  };
  return ($slots) => {
    const {
      props,
      threads,
      chat,
      selected,
      pending,
      search,
      panel,
      input,
      feed,
      copied,
      prompts,
      actions,
      capabilities,
      time,
      day,
      title,
      groups,
      transcript,
    } = viewValues(bindings);
    const { configured, models, canConfigure } = props;
    return (
      <>
        <Head title="AI Chat" />
        <AppLayout>
          <main
            data-sc7058c073=""
            className="chat"
            onKeyDown={($event: any) => {
              if ($event.key !== "Escape") return;
              bindings.panel.value = undefined;
            }}
          >
            <header data-sc7058c073="" className="flex items-center gap-3">
              <Sparkles className="accent hidden size-10 sm:block" />
              <div data-sc7058c073="" className="mr-auto">
                <h1
                  data-sc7058c073=""
                  className="flex items-center gap-3 text-[22px] font-extrabold leading-tight tracking-[-0.03em]"
                >
                  {" AI Chat "}
                  <span
                    data-sc7058c073=""
                    className="rounded-full bg-purple-100 px-3 py-1 text-[13px] font-bold text-purple-800"
                  >
                    Beta
                  </span>
                </h1>
                <p data-sc7058c073="" className="mt-1 hidden text-[15px] lg:block">
                  Your AI assistant for building, managing and growing your website.
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger
                  className="model"
                  disabled={pending}
                  aria-label="Choose AI provider and model"
                >
                  {selected ? (
                    <ProviderModel option={selected} compact />
                  ) : (
                    <>
                      <Box className="accent" />
                      Branble AI
                    </>
                  )}
                  <ChevronDown />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="max-h-[70dvh] w-[min(360px,92vw)] overflow-y-auto rounded-xl p-2 text-sm"
                >
                  {models.length ? (
                    <>
                      <DropdownMenuItem
                        className="flex gap-2 rounded-lg px-3 py-2"
                        onSelect={($event: any) => {
                          chat.selection = "";
                        }}
                      >
                        <Sparkles className="size-5 text-violet-600" />
                        <span data-sc7058c073="" className="flex-1 font-semibold">
                          Use settings default
                          <span data-sc7058c073="" className="block text-xs font-normal text-muted-foreground">
                            Follow your routing and fallback settings
                          </span>
                        </span>
                        {!chat.selection ? <Check className="size-4 text-violet-700" /> : null}
                      </DropdownMenuItem>
                      {each([...new Set(models.map((option) => option.source))], (source, __index) => (
                        <div data-sc7058c073="" key={source}>
                          <div
                            data-sc7058c073=""
                            className="px-3 pb-1 pt-3 text-xs font-semibold text-muted-foreground"
                          >
                            {source === "personal" ? "My providers" : "Platform models"}
                          </div>
                          {each(
                            models.filter((item) => item.source === source),
                            (option, __index) => (
                              <DropdownMenuItem
                                key={option.id}
                                className={cx(
                                  "flex gap-2 rounded-lg px-3 py-2",
                                  cx({ "bg-violet-100/60": chat.selection === option.id }),
                                )}
                                onSelect={($event: any) => {
                                  chat.selection = option.id;
                                }}
                              >
                                <ProviderModel option={option} />
                                {chat.selection === option.id ? (
                                  <Check className="size-4 text-violet-700" />
                                ) : null}
                              </DropdownMenuItem>
                            ),
                          )}
                        </div>
                      ))}
                    </>
                  ) : (
                    <p data-sc7058c073="" className="p-2">
                      No AI provider configured.
                    </p>
                  )}
                  {canConfigure ? (
                    <DropdownMenuItem asChild>
                      <a data-sc7058c073="" href={adminUrl("/website-settings/ai")} target="_blank" rel="noopener">
                        Manage AI providers
                      </a>
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
              <button
                data-sc7058c073=""
                className="primary px-4 sm:px-6"
                disabled={pending}
                onClick={($event: any) => {
                  select();
                }}
              >
                <Plus />
                {" New Chat"}
              </button>
            </header>
            <div data-sc7058c073="" className="workspace">
              {panel ? (
                <button
                  data-sc7058c073=""
                  aria-label="Close panel"
                  className="absolute inset-0 z-10 bg-black/20"
                  onClick={($event: any) => {
                    bindings.panel.value = undefined;
                  }}
                />
              ) : null}
              <aside data-sc7058c073="" className={cx("history", cx({ open: panel === "history" }))}>
                <button
                  data-sc7058c073=""
                  className="new"
                  disabled={pending}
                  onClick={($event: any) => {
                    select();
                  }}
                >
                  <Plus />
                  New Conversation
                </button>
                <label
                  data-sc7058c073=""
                  className="flex items-center gap-2 rounded-xl border border-violet-100 px-3 py-2.5 focus-within:border-purple-500"
                >
                  <Search />
                  <input
                    data-sc7058c073=""
                    value={search ?? ""}
                    onChange={($event: any) => {
                      bindings.search.value = $event.target.value;
                    }}
                    type="search"
                    className="min-w-0 flex-1 bg-transparent text-[13px] outline-none"
                    placeholder="Search conversations..."
                    aria-label="Search conversations"
                  />
                </label>
                <div data-sc7058c073="" className="min-h-24 flex-1 overflow-y-auto">
                  {each(groups, ([label, items]) => (
                    <section data-sc7058c073="" key={label}>
                      <h3 data-sc7058c073="" className="my-2 text-[13px] font-bold">
                        {label}
                      </h3>
                      {each(items, (item, __index) => (
                        <button
                          data-sc7058c073=""
                          key={threads.indexOf(item)}
                          className="entry"
                          aria-current={chat === item}
                          disabled={pending}
                          onClick={($event: any) => {
                            select(item);
                          }}
                        >
                          {item.starred ? <Star /> : <MessageSquareMore />}
                          <span data-sc7058c073="" className="flex-1 truncate text-left">
                            {title(item)}
                          </span>
                          <small data-sc7058c073="">{time(item.created)}</small>
                          <ChevronRight className="size-3" />
                        </button>
                      ))}
                    </section>
                  ))}
                  {!groups.size ? (
                    <p data-sc7058c073="" className="py-2 text-sm text-muted-foreground">
                      {search ? "No matching conversations" : "Your conversations will appear here."}
                    </p>
                  ) : null}
                </div>
                <div data-sc7058c073="" className="promo">
                  <Sparkles className="accent size-8" />
                  <h2 data-sc7058c073="" className="mt-2 text-lg font-extrabold">
                    Get more from AI
                  </h2>
                  <p data-sc7058c073="" className="mb-3">
                    Recent messages go to your configured AI provider. Leaving this page clears the chat.
                  </p>
                  {configured ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger className="primary px-4 text-sm" disabled={pending}>
                        <Sparkles />
                        Try a prompt
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        {each(prompts, (prompt, __index) => (
                          <DropdownMenuItem
                            key={prompt}
                            onSelect={($event: any) => {
                              suggest(prompt);
                            }}
                          >
                            {prompt}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </div>
              </aside>
              <section data-sc7058c073="" className="card conversation">
                <div
                  data-sc7058c073=""
                  className="flex min-h-[69px] shrink-0 items-center gap-2 border-b px-3 sm:px-5"
                >
                  <button
                    data-sc7058c073=""
                    className="history-toggle"
                    aria-label="Conversations"
                    onClick={($event: any) => {
                      bindings.panel.value = "history";
                    }}
                  >
                    <PanelLeft />
                  </button>
                  <span data-sc7058c073="" className="accent mr-1 hidden rounded-2xl bg-purple-100 p-2.5 sm:block">
                    <Sparkles />
                  </span>
                  <div data-sc7058c073="" className="mr-auto min-w-0">
                    <h2 data-sc7058c073="" className="truncate">
                      {title(chat)}
                    </h2>
                    <p data-sc7058c073="" className="truncate text-[13px]">
                      {"Branble AI • "}
                      {day(chat.created)}
                      {" at "}
                      {time(chat.created)}
                    </p>
                  </div>
                  <button
                    data-sc7058c073=""
                    aria-label="Star conversation"
                    aria-pressed={chat.starred}
                    disabled={!chat.messages.length}
                    onClick={($event: any) => {
                      chat.starred = !chat.starred;
                    }}
                  >
                    <Star className={cx({ "accent fill-current": chat.starred })} />
                  </button>
                  <button
                    data-sc7058c073=""
                    aria-label={copied ? "Copied" : "Copy conversation"}
                    title="Copy conversation"
                    disabled={!chat.messages.length}
                    onClick={copyChat}
                  >
                    {copied ? <Check /> : <Share />}
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger aria-label="More options">
                      <Ellipsis />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        disabled={!chat.messages.length}
                        onSelect={($event: any) => {
                          download(transcript, "branble-chat.txt");
                        }}
                      >
                        <Download />
                        Download conversation
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={pending}
                        onSelect={($event: any) => {
                          select();
                        }}
                      >
                        New chat
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <button
                    data-sc7058c073=""
                    className="details-toggle"
                    aria-label="Chat details and quick actions"
                    onClick={($event: any) => {
                      bindings.panel.value = "details";
                    }}
                  >
                    <PanelRight />
                  </button>
                </div>
                <div
                  data-sc7058c073=""
                  ref={scopeRef(bindings.feed)}
                  role="log"
                  aria-label="Conversation"
                  className="flex flex-1 flex-col gap-5 overflow-y-auto p-4 sm:px-7"
                >
                  {!chat.messages.length ? (
                    <div data-sc7058c073="" className="m-auto max-w-sm py-4 text-center">
                      <Sparkles className="accent mx-auto mb-4 size-12 rounded-2xl bg-purple-100 p-2" />
                      <h2 data-sc7058c073="">What would you like to create?</h2>
                      {configured ? (
                        <div data-sc7058c073="" className="mt-5 grid gap-2">
                          {each(prompts, (prompt, __index) => (
                            <button
                              data-sc7058c073=""
                              key={prompt}
                              className="rounded-xl border border-violet-100 p-3 text-sm"
                              onClick={($event: any) => {
                                suggest(prompt);
                              }}
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p data-sc7058c073="" className="mt-3 text-muted-foreground">
                          {" You can draft a message below. "}
                          {canConfigure ? (
                            <a
                              data-sc7058c073=""
                              className="accent underline"
                              href={adminUrl("/website-settings/ai")}
                            >
                              Configure AI in Settings
                            </a>
                          ) : (
                            <span data-sc7058c073="">
                              Ask your administrator to connect an AI provider to send it.
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  ) : null}
                  {each(chat.messages, (message, i) => (
                    <article
                      data-sc7058c073=""
                      key={i}
                      className={cx("message", cx(message.role))}
                      aria-label={message.role === "user" ? "You" : "Branble AI"}
                    >
                      <div data-sc7058c073="" className="bubble">
                        <p data-sc7058c073="" className="whitespace-pre-wrap">
                          {message.content}
                        </p>
                        {message.role === "assistant" && message.content.includes("```") ? (
                          <button
                            data-sc7058c073=""
                            className="primary mt-3 px-3 text-xs"
                            onClick={($event: any) => {
                              download(message.content, "branble-response.txt");
                            }}
                          >
                            <Download />
                            {"Download response "}
                          </button>
                        ) : null}
                      </div>
                      <time
                        data-sc7058c073=""
                        className="px-1 text-xs text-muted-foreground"
                        dateTime={message.at.toISOString()}
                      >
                        {time(message.at)}
                      </time>
                    </article>
                  ))}
                  {pending ? (
                    <span data-sc7058c073="" className="accent animate-pulse">
                      Writing a reply…
                    </span>
                  ) : null}
                </div>
                {chat.error ? (
                  <p data-sc7058c073="" role="alert" className="px-5 py-2 text-sm text-red-600">
                    {chat.error}
                  </p>
                ) : null}
                <form
                  data-sc7058c073=""
                  onSubmit={($event: any) => {
                    $event.preventDefault();
                    (send as Function)($event);
                  }}
                >
                  <textarea
                    data-sc7058c073=""
                    ref={scopeRef(bindings.input)}
                    value={chat.draft ?? ""}
                    onChange={($event: any) => {
                      chat.draft = $event.target.value;
                    }}
                    disabled={pending}
                    maxLength={4000}
                    rows={1}
                    aria-label="Message"
                    placeholder="Message Branble AI..."
                    className="block max-h-32 min-h-6 w-full resize-none bg-transparent outline-none [field-sizing:content]"
                    onKeyDown={($event: any) => {
                      if ($event.key !== "Enter") return;
                      if (configured && !$event.isComposing) {
                        $event.preventDefault();
                        send();
                      }
                    }}
                  />
                  <div data-sc7058c073="" className="mt-2 flex items-center gap-3">
                    <DropdownMenu>
                      <DropdownMenuTrigger aria-label="Suggested prompts" disabled={pending}>
                        <Plus />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        {each(prompts, (prompt, __index) => (
                          <DropdownMenuItem
                            key={prompt}
                            onSelect={($event: any) => {
                              suggest(prompt);
                            }}
                          >
                            {prompt}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <button
                      data-sc7058c073=""
                      type="button"
                      aria-label="Ask for code"
                      disabled={pending}
                      onClick={($event: any) => {
                        suggest("Write code for ");
                      }}
                    >
                      <CodeXml />
                    </button>
                    <small data-sc7058c073="" className="ml-auto text-xs text-muted-foreground">
                      {configured ? "Enter to send" : "Provider not configured"}
                    </small>
                    <button
                      data-sc7058c073=""
                      className="primary size-9"
                      aria-label="Send message"
                      disabled={!configured || pending || !chat.draft.trim()}
                    >
                      <SendHorizontal />
                    </button>
                  </div>
                </form>
              </section>
              <aside data-sc7058c073="" className={cx("details", cx({ open: panel === "details" }))}>
                <details data-sc7058c073="" open className="card">
                  <summary data-sc7058c073="" className="flex cursor-pointer items-center gap-2">
                    <Info className="accent" />
                    <h2 data-sc7058c073="">About This Chat</h2>
                    <ChevronDown className="ml-auto" />
                  </summary>
                  <dl data-sc7058c073="" className="mt-5 grid gap-3">
                    <div data-sc7058c073="">
                      <MessageSquareMore />
                      {"Topic "}
                      <dd data-sc7058c073="">{title(chat)}</dd>
                    </div>
                    <div data-sc7058c073="">
                      <Box />
                      {"Model "}
                      <dd data-sc7058c073="" className="text-right" title={selected?.model}>
                        {selected?.name ?? "Not configured"}
                        {selected ? (
                          <span
                            data-sc7058c073=""
                            className="block whitespace-normal break-all text-xs font-medium text-muted-foreground"
                          >
                            {selected.model}
                          </span>
                        ) : null}
                      </dd>
                    </div>
                    <div data-sc7058c073="">
                      <Clock />
                      {"Created "}
                      <dd data-sc7058c073="">
                        {day(chat.created)}
                        {", "}
                        {time(chat.created)}
                      </dd>
                    </div>
                    <div data-sc7058c073="">
                      <MessageSquareMore />
                      {"Messages "}
                      <dd data-sc7058c073="">{chat.messages.length}</dd>
                    </div>
                  </dl>
                </details>
                <section data-sc7058c073="" className="card">
                  <h2 data-sc7058c073="">
                    <Zap />
                    Quick Actions
                  </h2>
                  <div data-sc7058c073="" className="mt-3 grid grid-cols-2 gap-2.5">
                    {each(actions, ([icon, label, prompt]) => (
                      <button
                        data-sc7058c073=""
                        key={label}
                        className="action"
                        disabled={pending}
                        onClick={($event: any) => {
                          suggest(prompt);
                        }}
                      >
                        <Dynamic as={icon} className="accent size-6" />
                        {label}
                        <ChevronRight className="absolute right-2 top-5 size-4" />
                      </button>
                    ))}
                  </div>
                </section>
                <section data-sc7058c073="" className="card">
                  <h2 data-sc7058c073="">
                    <Sparkles />
                    What I Can Do
                  </h2>
                  <ul data-sc7058c073="" className="mt-4 grid gap-2 leading-5">
                    {each(capabilities, (item, __index) => (
                      <li data-sc7058c073="" key={item} className="flex gap-2">
                        <Check className="accent" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>
              </aside>
            </div>
          </main>
        </AppLayout>
      </>
    );
  };
});
export default AiChat;
