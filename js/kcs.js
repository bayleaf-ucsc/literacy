// Knowledge components: the small, nameable things a reader can know.
//
// Each id is kebab-case with a scene prefix (tok-, dist-, param-, ...). The
// site- ids are the essay's own conventions, the skill of reading this page;
// no explorable declares them: siteNeeds() below infers them from structure.
// `name` is 1-4 words. `gloss` is the one-line re-cue that this.cue(id)
// shows, so it must be true and useful on its own: Teach voice (plain,
// neutral, accurate), at most about 25 words, and in agreement with the
// essay's current prose. A <lit-teach> or <lit-aside> lists the KCs it
// teaches in its kc="..." attribute.

export const KCS = {
  // Reading this essay: its own conventions, taught in the prologue
  'site-predict': { name: 'Predictions open the work', gloss: 'Exercises open once you mark the lesson read and predict. Any answer opens them, you can change it later, and nothing is added up.' },
  'site-task': { name: 'Your task', gloss: '"Your task" states everything an exercise asks, often a rough estimate before a number is revealed. "Left to do" names what remains.' },
  'site-second': { name: 'A second exercise', gloss: 'Some scenes hold two exercises. The second opens once the first is done, and its prediction can build on what the first showed.' },
  'site-argue': { name: 'The argument', gloss: 'The margin argues and a Dissent argues back. Each scene asks your stance before you continue; every answer is fine and stays in this browser.' },

  // Prologue: reading, writing, counting
  'pro-read-dominates': { name: 'Mostly reading', gloss: 'Most of what an LLM does is read. Over an afternoon of agent work, it reads dozens, often hundreds, of tokens for every one it writes.' },
  'pro-numeracy': { name: 'Literacy counts', gloss: 'Literacy includes numeracy: AI literacy means counting tokens, parameters and prices well enough to check the claims made about them.' },

  // Tokens
  'tok-def': { name: 'Tokens', gloss: 'LLMs see tokens, not letters or words: words or pieces of words, each identified by a number from a fixed vocabulary.' },
  'tok-leading-space': { name: 'Spaces in tokens', gloss: 'Spaces and punctuation are often part of the token itself, so " cat" (with its leading space) and "cat" can be different tokens.' },
  'tok-dot-glyph': { name: 'The · mark', gloss: 'In this essay\'s token displays, a middle dot (·) marks a space built into a token.' },
  'tok-fixed-rules': { name: 'Tokenizers follow rules', gloss: 'A real tokenizer cuts text by fixed rules learned in advance; it does not search for the fewest possible tokens.' },
  'tok-language-cost': { name: 'Language cost', gloss: 'A vocabulary tuned mostly on English cuts other languages into more pieces, so the same idea can cost more tokens in another language.' },
  'tok-in-vs-out': { name: 'Input versus output', gloss: 'Tokens are a unit of counting, not money. Processing input tokens (reading) is priced differently from generating output tokens (writing).' },
  'tok-modalities': { name: 'Tokens beyond text', gloss: 'Audio, image and video systems tokenize too: short slices of time or small patches of pixels, turned into codebook entries or lists of numbers.' },

  // Distributions
  'dist-def': { name: 'Distribution', gloss: 'A model answers "which token goes here?" with a distribution: a score for every token in the vocabulary, all adding up to 1.' },
  'dist-causal': { name: 'Causal models', gloss: 'Causal language models predict only the next token at the end of a sequence, in reading order, which is why replies stream out.' },
  'dist-sampler': { name: 'The sampler', gloss: 'The sampler picks one token from the model\'s distribution, adds it to the context, and asks the model again, over and over.' },
  'dist-temperature': { name: 'Temperature', gloss: 'A sampler setting. Low temperature nearly always picks the top token; higher temperature gives less likely tokens a chance.' },
  'dist-prompt-context': { name: 'Prompt and context', gloss: 'The prompt and the context mean nearly the same thing: the text that shapes what gets sampled next.' },
  'dist-normalize': { name: 'Weights to shares', gloss: 'Relative weights become a distribution by scaling them so they add up to 100%.' },
  'dist-overlap': { name: 'Shared weight', gloss: 'Two distributions overlap where both give weight to the same tokens; the shared part is the smaller of the two at each token, summed.' },
  'dist-decision-model': { name: 'Decision models', gloss: 'Decision models read a context and return probabilities for a fixed set of answers, such as yes or no, without sampling any prose.' },

  // Parameters
  'param-def': { name: 'Parameters', gloss: 'Parameters are the numbers a model learned in training. Their count is fixed by the design, not by how much text it trained on.' },
  'param-count-names': { name: 'Size names', gloss: 'Models are named by parameter count: a "27B" model has 27 billion parameters. "Large" has no agreed threshold.' },
  'param-bytes': { name: 'Bytes per parameter', gloss: 'At roughly one byte per parameter, a model\'s size in billions of parameters is about its size in gigabytes.' },
  'param-bits': { name: 'Bits per parameter', gloss: 'A byte is 8 bits. Models are often stored at 4 bits per parameter, half a byte, so memory is parameters times bits divided by 8.' },
  'param-overhead': { name: 'Working room', gloss: 'A running model needs extra memory beyond its stored size as working room; the exercises here add about 20%.' },
  'param-fit': { name: 'Does it fit?', gloss: 'A model fits on a device when its stored size plus working room is no more than the device\'s memory.' },
  'param-fit-vs-speed': { name: 'Fit is not speed', gloss: 'Whether a model fits on a device and whether that device runs it quickly are separate questions.' },
  'param-20x': { name: '20 tokens per parameter', gloss: 'One rule of thumb trains on about 20 tokens for every parameter; many modern models are trained on far more.' },
  'param-words-per-token': { name: 'Words per token', gloss: 'A token is about three quarters of a word of English text.' },
  'param-pages': { name: 'Pages of text', gloss: 'A textbook page holds about 1,000 words, so tokens times 0.75, divided by 1,000, estimates the pages a model was trained on.' },

  // Post-training
  'post-phases': { name: 'Two training phases', gloss: 'Chatbots are pre-trained on general text, then post-trained on examples of a good Assistant answering User requests.' },
  'post-base-continues': { name: 'Base models', gloss: 'A base (foundation) model has only pre-training. It keeps writing more text in the style of whatever is in its context.' },
  'post-fewshot': { name: 'Few-shot chat', gloss: 'A base model can chat if its context holds a few User/Assistant examples, but it may break format, fail to stop or wander.' },
  'post-stop-sequence': { name: 'Stop sequence', gloss: 'A stop sequence is text, such as "User:", that tells the software running the model to cut generation off when it appears.' },
  'post-chat-template': { name: 'Chat template', gloss: 'Post-trained models read conversations wrapped in special marker tokens for each role, a chat template, rather than plain "User:" lines.' },
  'post-quirks': { name: 'Post-training quirks', gloss: 'Heavy post-training makes a model stay on topic and take turns, but adds quirks: favorite words, favorite punctuation, flattery.' },
  'post-labor': { name: 'Graders\' labor', gloss: 'The Assistant character is shaped by paid crowds of workers who grade model outputs during post-training.' },

  // Agents
  'agent-reasoning': { name: 'Reasoning', gloss: 'Reasoning is text the model writes between special markers before its answer: it talks to itself to work through a problem step by step.' },
  'agent-toolcall-is-text': { name: 'Tool calls are text', gloss: 'A tool call is text the model writes between its own markers: a description of an action. The model cannot act on its own.' },
  'agent-who-executes': { name: 'Who runs tool calls', gloss: 'The software running the model, later called the harness, carries out a finished tool call, puts the result in the context, and resumes generation.' },
  'agent-hidden-preamble': { name: 'System prompt', gloss: 'Before your message, the software puts a system prompt of standing instructions and a description of every tool. The model reads it every call.' },
  'agent-def': { name: 'Agent', gloss: 'An agent is a model that uses tools on its own, in a loop, to reach a goal on someone\'s behalf. Its actions have real consequences.' },
  'agent-tokens-vs-screen': { name: 'Hidden token count', gloss: 'With reasoning and tools, tokens processed stop matching the text on screen: one short request can set off long chains of calls and thinking.' },
  'agent-model-call-rereads': { name: 'Every call re-reads', gloss: 'Each new model call reads the whole context from the top, so the cost of a long conversation or agent session is mostly reading.' },
  'agent-approval-policy': { name: 'Approval policy', gloss: 'Whether a tool call runs freely, asks the person first, or is never allowed is a setting in the software running the model.' },

  // Caching
  'cache-def': { name: 'Caching', gloss: 'Caching keeps the processed version of a context, so a repeated prefix of input tokens is reused cheaply instead of processed again.' },
  'cache-price-tiers': { name: 'Three price tiers', gloss: 'Providers charge much less for cached input than for fresh input, and much less for either than for output.' },
  'cache-prologue-callback': { name: 'Mostly cached input', gloss: 'In agentic sessions, most tokens are cached input: the model re-reading context that you, your files, tools and its earlier turns wrote.' },
  'cache-quadratic': { name: 'Re-reading adds up', gloss: 'If every step re-reads everything before it, the running total of tokens read grows with the square of the number of steps.' },
  'cache-turn': { name: 'Turn as model call', gloss: 'In the caching exercises a turn means one model call. One request from a person can take several model calls.' },
  'cache-real-limits': { name: 'Real caches', gloss: 'Real caches expire after idle minutes or get evicted, miss from the first changed token onward, and sometimes cost extra to write.' },
  'cache-context-cost': { name: 'Context costs every turn', gloss: 'Every token of starting context is re-read on every model call, so its price is paid again each turn, cheaply when cached.' },

  // Unbundling
  'unb-three-layers': { name: 'Three layers', gloss: 'A chat app bundles three layers: a client (app or website), an inference provider (whoever runs the model), and a model.' },
  'unb-open-weights': { name: 'Open-weight models', gloss: 'Open-weight models can be downloaded, so many providers, and you, can run the same one, within its license and your hardware.' },
  'unb-marketplace': { name: 'Marketplaces', gloss: 'Marketplaces such as OpenRouter sell access to many providers, which offer overlapping catalogs of models.' },
  'unb-api-resale': { name: 'Closed models', gloss: 'Closed models run only where their lab allows, though other services may pass requests on to the lab\'s API.' },
  'unb-bayleaf': { name: 'BayLeaf\'s role', gloss: 'BayLeaf lets UCSC people try different clients, providers and models. It has no UCSC model; it helps combine campus knowledge with existing models.' },
  'unb-fit-to-need': { name: 'Different needs, different stacks', gloss: 'No single client, provider and model serves every need: offline use, privacy, cost and hard reasoning can pull apart, so keep alternatives.' },

  // Harness
  'harness-def': { name: 'Harness', gloss: 'A harness is the software around a model that gives it tools, runs its tool calls and the loop, and manages its context.' },
  'harness-bash-power': { name: 'Bash-only harness', gloss: 'A harness with one tool, bash, lets an agent do almost anything through the command line, but its work is hard to follow without reading code.' },
  'harness-legibility': { name: 'Legible tools', gloss: 'Named tools such as read, write, search or click produce chains of calls that tell a story a person can follow.' },
  'harness-self-extension': { name: 'Self-extension', gloss: 'An agent can write a small script and run it through bash: a new command for itself, not a new tool. Only the harness adds tools.' },
  'harness-reply-tool': { name: 'Replying is a tool', gloss: 'Even a simple chatbot has a harness with a single tool, send_reply_to_user.' },

  // Skills
  'skills-agentsmd': { name: 'AGENTS.md', gloss: 'AGENTS.md is a plain text file in a project folder. Many harnesses show its contents to the agent when a session starts.' },
  'skills-description': { name: 'Skill descriptions', gloss: 'A SKILL.md has a description. The agent sees every description up front and loads a skill\'s full text only when one matches the task.' },
  'skills-self-authoring': { name: 'Agents edit their files', gloss: 'Most harnesses let agents edit their own AGENTS.md and SKILL.md files, and since they are plain text you can audit and edit them too.' },
  'skills-chars-per-token': { name: 'Characters per token', gloss: 'English text runs at roughly 4 characters per token.' },

  // Publishing
  'pub-share-files': { name: 'Sharing is files', gloss: 'Sharing an agent usually means sharing files, such as an AGENTS.md or SKILL.md at a URL. The other person keeps their own client, harness and model.' },
  'pub-robots': { name: 'robots.txt', gloss: 'robots.txt, from around 1994, is a file telling automated visitors, mostly search crawlers, how to behave on a site.' },
  'pub-robots-voluntary': { name: 'A request, not a lock', gloss: 'robots.txt is a request, not a lock: well-behaved crawlers follow it, but nothing forces a visitor to.' },
  'pub-robots-syntax': { name: 'robots.txt rules', gloss: 'A robots.txt group starts with "User-agent: name" and lists rules under it, one per line, such as "Disallow: /members/".' },
  'pub-html-markup': { name: 'Markup is heavy', gloss: 'A web page built for human eyes is mostly markup, so an agent reading the HTML wades through far more tokens than the text itself.' },
  'pub-llmstxt': { name: 'llms.txt', gloss: 'llms.txt, from 2024, is a plain-text summary of a site for LLM agents. It works like an AGENTS.md for a website.' },
  'pub-openapi': { name: 'openapi.json', gloss: 'An openapi.json formally describes a site\'s API so a program can use it directly, with no LLM needed. Agents can build tools from it.' },
  'pub-api-key': { name: 'API keys', gloss: 'Machines usually cannot log in with an email and password, so a service used by your agent will often need an API key.' },
  'pub-mcp': { name: 'MCP', gloss: 'The Model Context Protocol (MCP) is one effort to standardize how prompts, tools and context are shared. Sharing agents does not require it.' },
  'pub-llmstxt-curated': { name: 'Summaries are chosen', gloss: 'An llms.txt holds only what its author chose to include; an agent reading only the summary never sees what was left out.' },

  // Retention
  'ret-unintended-authorship': { name: 'Unintended authorship', gloss: 'Many first-party providers log activity and some train on it, so a casual chat can become material for someone else\'s next model.' },
  'ret-zdr': { name: 'Zero data retention', gloss: 'Zero data retention (ZDR) is a retention promise: the provider does not store your content at all, not even for a few days.' },
  'ret-metadata': { name: 'ZDR\'s wrinkle', gloss: 'A ZDR provider may still analyze your content as it passes through, or keep metadata about it.' },
  'ret-zoa': { name: 'Zero operator access', gloss: 'Zero operator access (ZOA) is an access property: the operator has no technical means to read your content, even while it passes through.' },
  'ret-attestation': { name: 'Attestation', gloss: 'Confidential computing uses hardware that can prove what code it is running, which makes it hard for an operator to switch to reading your content.' },
  'ret-bayleaf-api': { name: 'BayLeaf API', gloss: 'BayLeaf\'s API keeps no prompt or completion content and turns off operator logging: a strong ZOA posture, not a hardware guarantee.' },
  'ret-bayleaf-sealed': { name: 'BayLeaf Sealed', gloss: 'BayLeaf\'s Sealed lane encrypts requests to an attested enclave, so BayLeaf only carries ciphertext.' },
  'ret-bayleaf-chat': { name: 'BayLeaf Chat', gloss: 'BayLeaf Chat deliberately stores your conversation history, so it cannot be ZOA; ZDR applies only at the inference step.' },
  'ret-client-history': { name: 'Clients keep history', gloss: 'ZDR binds the provider, not the client: an app that keeps your history holds a readable copy whatever the provider promises.' },
  'ret-consent': { name: 'Yours to send?', gloss: 'No privacy setup decides whether content was yours to send. Telling someone after the fact is disclosure, not consent.' },

  // Injection
  'inj-def': { name: 'Prompt injection', gloss: 'Prompt injection is text placed in content an agent reads, written to make it act against its user. Models cannot reliably tell data from instructions.' },
  'inj-skill-from-url': { name: 'Skills from strangers', gloss: 'Installing a SKILL.md from a URL is a bit like running a stranger\'s program, except the program is written in plain language.' },
  'inj-audit-skill': { name: 'Read before installing', gloss: 'Read a skill or AGENTS.md yourself before installing it. It is plain text, so you can.' },
  'inj-least-privilege': { name: 'Least privilege', gloss: 'Give agents only the tools and access a task needs; a capability the agent lacks cannot be turned against you.' },
  'inj-person-in-loop': { name: 'Person in the loop', gloss: 'Keep a person in the loop for actions that are hard to undo or that send things out into the world.' },
  'inj-trifecta': { name: 'The lethal trifecta', gloss: 'Be most wary when an agent has all three at once: private data, untrusted content, and a way to send things out.' },
  'inj-structural-vs-request': { name: 'Boundaries, not requests', gloss: 'Asking the model to ignore injected instructions holds only some of the time. Removing or gating a capability is a boundary.' },
  'inj-fetch-exfil': { name: 'Leaking by fetch', gloss: 'An agent can leak data by fetching a web address with the data tucked into it, so fetch is a way to send things out.' },
  'inj-unread-code': { name: 'Unread code', gloss: 'A line that downloads and runs a script hands your agent to whoever controls that script, now and after any later change.' },

  // Costs
  'cost-size-price': { name: 'Size and price', gloss: 'Bigger models generally cost more to use, roughly in proportion to size. Output token prices can differ 1,000-fold between models.' },
  'cost-active-params': { name: 'Active parameters', gloss: 'Cost tracks active parameters more than total; faster service costs more, and lower-precision versions can cost less.' },
  'cost-measure': { name: 'Measuring bigger', gloss: 'Knowledge is measured with exams, attention by finding a detail in a long document, and tool wisdom by steps needed for a checkable task.' },
  'cost-price-x-tokens': { name: 'Price times tokens', gloss: 'A bill is price per token times tokens used, so a cheaper price can still lose if the job takes many more tokens.' },
  'cost-wise-cheaper': { name: 'Wise can be cheaper', gloss: 'A model with expensive output tokens can cost less overall if it uses fewer tokens and steps to finish the job.' },
  'cost-blended-rate': { name: 'Real bills mix rates', gloss: 'Real bills price input, cached input and output tokens differently, so one price per token is a simplification.' },
  'cost-energy': { name: 'Energy, data, hardware', gloss: 'Training and running models takes energy, data and hardware, and bigger models take more of all three for each token.' },
  'cost-retrieval': { name: 'Retrieval', gloss: 'A small model can answer well by searching a trusted source and reading relevant passages into its context, then citing them.' },
  'cost-done-first': { name: 'Enough for the job', gloss: 'Before choosing a model, settle with the people a job affects what counts as done, then pick the cheapest route that meets it.' },

  // Home
  'home-browser': { name: 'Models in the browser', gloss: 'Libraries such as Transformers.js run small models in a web page on your graphics chip. The page\'s code, extensions and OS stay in the picture.' },
  'home-localhost': { name: 'Models on localhost', gloss: 'Apps such as Ollama, LM Studio and oMLX serve a model at localhost with a provider-style API that any configurable client can use.' },
  'home-memory-budgets': { name: 'Memory budgets', gloss: 'A web page gets only part of a device\'s memory (here about a quarter, at most 4 GB); a local server can use most of it.' },
  'home-pouch-roots': { name: 'Trust roots', gloss: 'Pouch names its trust roots out loud: BayLeaf, your browser, and your own machine. Every setup has roots you must trust.' },
  'home-you-are-provider': { name: 'You are the provider', gloss: 'Running inference yourself makes you the provider: no outside provider retains prompts if the path is truly local, and you keep it running.' },
  'home-tradeoffs': { name: 'Each step trades', gloss: 'Each move toward running models yourself trades something: convenience, capability, money, energy or upkeep.' },
  'home-power-cost': { name: 'Electricity at home', gloss: 'Running a model yourself costs electricity: watts times hours gives kilowatt-hours, times the price per kWh. A laptop hour costs cents.' },

  // Coda and epilogue
  'coda-literacy': { name: 'Literacy, tested', gloss: 'This essay\'s test of literacy: write something another person\'s agent can read and use, on a different client, provider and model.' },
  'roots-radical': { name: 'Radical', gloss: 'Radical comes from the Latin radix, root: understanding something so thoroughly that your relation to it changes.' },
};

// What reading the essay itself asks of an exercise, from where it sits: every
// exercise opens on a prediction and states a task, and the nth exercise in a
// scene (0-based) past the first waits on the one above it. The shell, not the
// explorable, shows that last one's "Remember:" line. A stance asks for STANCE_NEEDS.
export function siteNeeds(nth) {
  return { 'site-predict': 'assumed', 'site-task': 'assumed', ...(nth ? { 'site-second': 'cue' } : {}) };
}
export const STANCE_NEEDS = ['site-argue'];

// A spin's declared knowledge with the site's needs folded in.
export function withSite(k, nth) {
  return { needs: { ...siteNeeds(nth), ...(k?.needs || {}) }, teaches: k?.teaches || [] };
}
