/* Fully playable authored web and AI campaigns. */
const CAMPAIGNS = {
  "web": {
    "description": "Full-stack campaign · HTML, CSS, JavaScript, APIs, React, SQL, security and deployment",
    "levels": [
      {
        "title": "Semantic HTML",
        "category": "HTML",
        "entry": [
          "Build a page with a heading, navigation and main content.",
          "Choose elements by meaning, not appearance.",
          "Identify the page title and its heading.",
          "Navigation contains links that move between pages.",
          "Choose elements by meaning, not appearance.\nMain contains the unique primary content.\n// JAVASCRIPT\n<header><h1>My app</h1></header>\n<nav><a href='/'>Home</a></nav>\n<main><article>Lesson</article></main>",
          [
            [
              [
                "Page",
                "Header",
                "Main"
              ],
              0,
              "Identify the page title and its heading."
            ],
            [
              [
                "Header",
                "Nav",
                "Main"
              ],
              1,
              "Navigation contains links that move between pages."
            ],
            [
              [
                "Main",
                "Article",
                "Content"
              ],
              2,
              "Main contains the unique primary content."
            ]
          ],
          [
            [
              "Which element contains the main content?",
              "main",
              "Which element groups navigation links?",
              "nav"
            ],
            [
              "Which element is a top-level page heading?",
              "h1",
              "Why choose semantic elements?",
              "meaning"
            ]
          ]
        ],
        "choices": [
          [
            [
              "div",
              "main",
              "footer"
            ],
            [
              "nav",
              "span",
              "em"
            ]
          ],
          [
            [
              "h4",
              "h1",
              "p"
            ],
            [
              "meaning",
              "color",
              "animation"
            ]
          ]
        ]
      },
      {
        "title": "CSS Box Model",
        "category": "CSS",
        "entry": [
          "Understand content, padding, border and margin.",
          "With border-box, the declared width includes padding and border.",
          "Start with a declared width of 200px.",
          "Subtract both padding edges and both borders: 200 - 40 - 4 = 156.",
          "With border-box, the declared width includes padding and border.\nThe border-box width stays 200px.\n// JAVASCRIPT\n.card { box-sizing: border-box; width: 200px; padding: 20px; border: 2px solid; }",
          [
            [
              [
                "content 156",
                "padding 40",
                "border 4"
              ],
              0,
              "Start with a declared width of 200px."
            ],
            [
              [
                "156",
                "40",
                "4"
              ],
              1,
              "Subtract both padding edges and both borders: 200 - 40 - 4 = 156."
            ],
            [
              [
                "outer width",
                "200",
                "margin separate"
              ],
              2,
              "The border-box width stays 200px."
            ]
          ],
          [
            [
              "For a 200px border-box with 20px padding on each side and 2px borders, content width?",
              "156",
              "What does border-box include in declared width?",
              "padding and border"
            ],
            [
              "A 100px content-box with 10px padding per side and no border: outer width?",
              "120",
              "Which property controls the sizing model?",
              "box-sizing"
            ]
          ]
        ],
        "choices": [
          [
            [
              "156",
              "200",
              "244"
            ],
            [
              "margin",
              "padding and border",
              "only content"
            ]
          ],
          [
            [
              "100",
              "110",
              "120"
            ],
            [
              "display",
              "box-sizing",
              "position"
            ]
          ]
        ]
      },
      {
        "title": "JavaScript Arrays",
        "category": "JavaScript",
        "entry": [
          "Transform and filter lists without changing the original array.",
          "Use map to transform every element and filter to retain matching values.",
          "Read each array element.",
          "Map returns each doubled value.",
          "Use map to transform every element and filter to retain matching values.\nFilter retains only the elements that pass the test.\n// JAVASCRIPT\nconst nums = [1,2,3];\nconst doubled = nums.map(n => n * 2);\nconst evens = nums.filter(n => n % 2 === 0);",
          [
            [
              [
                "1",
                "2",
                "3"
              ],
              0,
              "Read each array element."
            ],
            [
              [
                "2",
                "4",
                "6"
              ],
              1,
              "Map returns each doubled value."
            ],
            [
              [
                "keep?",
                "2",
                "only"
              ],
              2,
              "Filter retains only the elements that pass the test."
            ]
          ],
          [
            [
              "What is [1,2,3].map(n => n*2)?",
              "[2,4,6]",
              "Which method selects matching values?",
              "filter"
            ],
            [
              "What is [1,2,3].filter(n => n>1)?",
              "[2,3]",
              "Does map mutate the original array?",
              "no"
            ]
          ]
        ],
        "choices": [
          [
            [
              "[1,2,3]",
              "[2,4,6]",
              "[6]"
            ],
            [
              "map",
              "filter",
              "push"
            ]
          ],
          [
            [
              "[1]",
              "[2,3]",
              "[1,2,3]"
            ],
            [
              "yes",
              "no",
              "always"
            ]
          ]
        ]
      },
      {
        "title": "DOM Events",
        "category": "JavaScript",
        "entry": [
          "Respond to user interactions in the browser.",
          "Attach a listener to an element and update the DOM inside the handler.",
          "Register a listener before the click.",
          "The browser calls the handler when clicked.",
          "Attach a listener to an element and update the DOM inside the handler.\nUpdate the output safely using textContent.\n// JAVASCRIPT\nbutton.addEventListener('click', () => {\n  output.textContent = 'Clicked!';\n});",
          [
            [
              [
                "button",
                "click",
                "handler"
              ],
              0,
              "Register a listener before the click."
            ],
            [
              [
                "click",
                "handler",
                "output"
              ],
              1,
              "The browser calls the handler when clicked."
            ],
            [
              [
                "output",
                "Clicked!",
                "done"
              ],
              2,
              "Update the output safely using textContent."
            ]
          ],
          [
            [
              "Which event fires when a button is activated by a click?",
              "click",
              "Which method registers an event callback?",
              "addEventListener"
            ],
            [
              "Which property inserts plain text safely?",
              "textContent",
              "What runs when a registered event occurs?",
              "handler"
            ]
          ]
        ],
        "choices": [
          [
            [
              "load",
              "click",
              "change"
            ],
            [
              "addEventListener",
              "querySelector",
              "textContent"
            ]
          ],
          [
            [
              "innerHTML",
              "textContent",
              "style"
            ],
            [
              "handler",
              "CSS file",
              "URL"
            ]
          ]
        ]
      },
      {
        "title": "HTTP Requests",
        "category": "Networking",
        "entry": [
          "Follow a request from browser to server and back.",
          "Choose the correct HTTP method and inspect the response status.",
          "The browser requests a resource with GET.",
          "The server returns a status and JSON body.",
          "Choose the correct HTTP method and inspect the response status.\nCheck res.ok before reading the data.\n// JAVASCRIPT\nconst res = await fetch('/api/topics');\nif (!res.ok) throw new Error('Request failed');\nconst topics = await res.json();",
          [
            [
              [
                "GET",
                "/api/topics",
                "server"
              ],
              0,
              "The browser requests a resource with GET."
            ],
            [
              [
                "server",
                "200",
                "JSON"
              ],
              1,
              "The server returns a status and JSON body."
            ],
            [
              [
                "browser",
                "parse",
                "render"
              ],
              2,
              "Check res.ok before reading the data."
            ]
          ],
          [
            [
              "Which method normally reads a resource?",
              "GET",
              "What does HTTP 200 mean?",
              "success"
            ],
            [
              "What status indicates a missing resource?",
              "404",
              "Which method converts JSON response into a JS value?",
              "json()"
            ]
          ]
        ],
        "choices": [
          [
            [
              "POST",
              "GET",
              "DELETE"
            ],
            [
              "redirect",
              "success",
              "not found"
            ]
          ],
          [
            [
              "200",
              "404",
              "500"
            ],
            [
              "json()",
              "map()",
              "send()"
            ]
          ]
        ]
      },
      {
        "title": "REST APIs",
        "category": "Backend",
        "entry": [
          "Design predictable CRUD routes.",
          "Use resource nouns and the HTTP method that matches the intended operation.",
          "Identify the collection or item.",
          "Create with POST and return 201 when created.",
          "Use resource nouns and the HTTP method that matches the intended operation.\nUse PATCH for a partial update.\n// JAVASCRIPT\nGET /api/tasks\nPOST /api/tasks\nPATCH /api/tasks/3\nDELETE /api/tasks/3",
          [
            [
              [
                "resource",
                "tasks",
                "GET"
              ],
              0,
              "Identify the collection or item."
            ],
            [
              [
                "new task",
                "POST",
                "201"
              ],
              1,
              "Create with POST and return 201 when created."
            ],
            [
              [
                "task 3",
                "PATCH",
                "updated"
              ],
              2,
              "Use PATCH for a partial update."
            ]
          ],
          [
            [
              "Which method creates a task in a collection?",
              "POST",
              "Which status commonly means a resource was created?",
              "201"
            ],
            [
              "Which method applies a partial update?",
              "PATCH",
              "Which route targets task 3?",
              "/api/tasks/3"
            ]
          ]
        ],
        "choices": [
          [
            [
              "GET",
              "POST",
              "DELETE"
            ],
            [
              "200",
              "201",
              "404"
            ]
          ],
          [
            [
              "GET",
              "PATCH",
              "HEAD"
            ],
            [
              "/api/tasks",
              "/api/tasks/3",
              "/api"
            ]
          ]
        ]
      },
      {
        "title": "React State",
        "category": "Frontend",
        "entry": [
          "Update a component when data changes.",
          "Call the state setter with an updater when the next value depends on the previous value.",
          "Initial state is 0.",
          "The click schedules an update.",
          "Call the state setter with an updater when the next value depends on the previous value.\nReact renders the updated value.\n// JAVASCRIPT\nconst [count, setCount] = useState(0);\n<button onClick={() => setCount(c => c+1)}>{count}</button>",
          [
            [
              [
                "count",
                "0",
                "render"
              ],
              0,
              "Initial state is 0."
            ],
            [
              [
                "click",
                "setCount",
                "next"
              ],
              1,
              "The click schedules an update."
            ],
            [
              [
                "count",
                "1",
                "render"
              ],
              2,
              "React renders the updated value."
            ]
          ],
          [
            [
              "After one +1 click from 0, count?",
              "1",
              "Which hook holds local component state?",
              "useState"
            ],
            [
              "Which function updates state?",
              "setCount",
              "When next state depends on old state, prefer?",
              "updater function"
            ]
          ]
        ],
        "choices": [
          [
            [
              "0",
              "1",
              "2"
            ],
            [
              "useEffect",
              "useState",
              "useRef"
            ]
          ],
          [
            [
              "count",
              "setCount",
              "useRef"
            ],
            [
              "mutating count",
              "updater function",
              "reload"
            ]
          ]
        ]
      },
      {
        "title": "SQL Queries",
        "category": "Database",
        "entry": [
          "Select and filter rows with SQL.",
          "Use WHERE to filter rows and ORDER BY to sort results.",
          "Read each student's score.",
          "WHERE keeps scores at least 80.",
          "Use WHERE to filter rows and ORDER BY to sort results.\nORDER BY DESC produces highest first.\n// JAVASCRIPT\nSELECT name FROM students WHERE score >= 80 ORDER BY score DESC;",
          [
            [
              [
                "A:72",
                "B:91",
                "C:80"
              ],
              0,
              "Read each student's score."
            ],
            [
              [
                "B:91",
                "C:80",
                "filter"
              ],
              1,
              "WHERE keeps scores at least 80."
            ],
            [
              [
                "B",
                "C",
                "output"
              ],
              2,
              "ORDER BY DESC produces highest first."
            ]
          ],
          [
            [
              "Which clause filters rows?",
              "WHERE",
              "Which keyword sorts highest first?",
              "DESC"
            ],
            [
              "Rows A:72 B:91 C:80; WHERE score >=80 retains?",
              "B,C",
              "Which clause chooses output columns?",
              "SELECT"
            ]
          ]
        ],
        "choices": [
          [
            [
              "SELECT",
              "WHERE",
              "FROM"
            ],
            [
              "ASC",
              "DESC",
              "LIMIT"
            ]
          ],
          [
            [
              "A,B",
              "B,C",
              "C"
            ],
            [
              "SELECT",
              "WHERE",
              "GROUP BY"
            ]
          ]
        ]
      },
      {
        "title": "Authentication Basics",
        "category": "Security",
        "entry": [
          "Separate proving identity from checking permissions.",
          "Verify credentials on the server; check access for every protected operation.",
          "Validate the session on the server.",
          "Check the authenticated user's permission.",
          "Verify credentials on the server; check access for every protected operation.\nOnly return protected data when authorized.\n// JAVASCRIPT\n// Server pseudocode\nconst user = verifySession(request);\nif (!user) return 401;\nif (!canRead(user, resource)) return 403;",
          [
            [
              [
                "request",
                "session",
                "verify"
              ],
              0,
              "Validate the session on the server."
            ],
            [
              [
                "valid user",
                "permission",
                "check"
              ],
              1,
              "Check the authenticated user's permission."
            ],
            [
              [
                "allowed",
                "data",
                "response"
              ],
              2,
              "Only return protected data when authorized."
            ]
          ],
          [
            [
              "Proving who a user is is called?",
              "authentication",
              "Checking what they can access is?",
              "authorization"
            ],
            [
              "Missing or invalid authentication generally yields?",
              "401",
              "Authenticated but forbidden generally yields?",
              "403"
            ]
          ]
        ],
        "choices": [
          [
            [
              "authorization",
              "authentication",
              "encryption"
            ],
            [
              "authentication",
              "authorization",
              "rendering"
            ]
          ],
          [
            [
              "200",
              "401",
              "404"
            ],
            [
              "201",
              "403",
              "500"
            ]
          ]
        ]
      },
      {
        "title": "Deploy and Debug",
        "category": "Full-stack",
        "entry": [
          "Ship an app while keeping server credentials away from the browser.",
          "Check build, logs and health; secrets belong in server environment variables.",
          "Run tests and build the application.",
          "Deploy and inspect the running service.",
          "Check build, logs and health; secrets belong in server environment variables.\nKeep API credentials on the server.\n// JAVASCRIPT\n// Server only\nconst key = process.env.API_KEY;\n// Browser calls your server endpoint, never receives the key.",
          [
            [
              [
                "commit",
                "build",
                "test"
              ],
              0,
              "Run tests and build the application."
            ],
            [
              [
                "deploy",
                "health",
                "logs"
              ],
              1,
              "Deploy and inspect the running service."
            ],
            [
              [
                "browser",
                "server",
                "secret stays server"
              ],
              2,
              "Keep API credentials on the server."
            ]
          ],
          [
            [
              "Where should a private API key live?",
              "server environment",
              "Which check detects a build-time syntax failure?",
              "build"
            ],
            [
              "What should you inspect after an unexpected server error?",
              "server logs",
              "Should secret keys be committed to Git?",
              "no"
            ]
          ]
        ],
        "choices": [
          [
            [
              "client JavaScript",
              "server environment",
              "public README"
            ],
            [
              "build",
              "design color",
              "favicon"
            ]
          ],
          [
            [
              "font",
              "server logs",
              "screen size"
            ],
            [
              "yes",
              "no",
              "sometimes publicly"
            ]
          ]
        ]
      }
    ]
  },
  "ai": {
    "description": "AI campaign · LLMs, prompts, embeddings, RAG, agents, evaluation, voice and documents",
    "levels": [
      {
        "title": "What is an LLM?",
        "category": "AI foundations",
        "entry": [
          "Understand how language models predict tokens from context.",
          "A language model predicts likely next tokens; it does not guarantee factual truth.",
          "The input is split into tokens.",
          "The model assigns probabilities to next tokens.",
          "A language model predicts likely next tokens; it does not guarantee factual truth.\nThe selected token extends the context.\n// PYTHON\nInput: The sky is\nPossible next token: blue\nContinue until the response ends.",
          [
            [
              [
                "The",
                "sky",
                "is"
              ],
              0,
              "The input is split into tokens."
            ],
            [
              [
                "context",
                "probability",
                "blue"
              ],
              1,
              "The model assigns probabilities to next tokens."
            ],
            [
              [
                "The sky is",
                "blue",
                "next"
              ],
              2,
              "The selected token extends the context."
            ]
          ],
          [
            [
              "What does a language model predict next?",
              "token",
              "Is the most likely completion always factually true?",
              "no"
            ],
            [
              "What guides prediction?",
              "context",
              "A model's confident false claim is often called?",
              "hallucination"
            ]
          ]
        ],
        "choices": [
          [
            [
              "database",
              "token",
              "pixel"
            ],
            [
              "yes",
              "no",
              "always"
            ]
          ],
          [
            [
              "context",
              "a mouse",
              "screen size"
            ],
            [
              "compilation",
              "hallucination",
              "encryption"
            ]
          ]
        ]
      },
      {
        "title": "Prompt Engineering",
        "category": "GenAI",
        "entry": [
          "Write clear instructions with relevant context and output format.",
          "Specify task, audience, constraints and expected output.",
          "State the task and audience.",
          "Add relevant context and the output constraint.",
          "Specify task, audience, constraints and expected output.\nReview the resulting answer against the prompt.\n// PYTHON\nExplain binary search to a beginner.\nUse a 4-element example.\nReturn exactly three short steps.",
          [
            [
              [
                "task",
                "audience",
                "example"
              ],
              0,
              "State the task and audience."
            ],
            [
              [
                "constraints",
                "format",
                "context"
              ],
              1,
              "Add relevant context and the output constraint."
            ],
            [
              [
                "model",
                "structured answer",
                "review"
              ],
              2,
              "Review the resulting answer against the prompt."
            ]
          ],
          [
            [
              "Which prompt is clearer?",
              "explain with example",
              "What is a requested JSON schema an example of?",
              "output format"
            ],
            [
              "What helps the model tailor a lesson?",
              "audience",
              "Should important constraints be explicit?",
              "yes"
            ]
          ]
        ],
        "choices": [
          [
            [
              "tell me stuff",
              "explain with example",
              "anything"
            ],
            [
              "output format",
              "random seed",
              "file storage"
            ]
          ],
          [
            [
              "audience",
              "random punctuation",
              "font"
            ],
            [
              "yes",
              "no",
              "never"
            ]
          ]
        ]
      },
      {
        "title": "Tokens and Context",
        "category": "LLM fundamentals",
        "entry": [
          "Distinguish a context window from tokenization.",
          "Tokens are units of text; a context window limits how much input/output the model can process.",
          "The tokenizer breaks text into model units.",
          "Input and generated tokens use the context budget.",
          "Tokens are units of text; a context window limits how much input/output the model can process.\nGeneration stops at its configured limit or end.\n// PYTHON\ntokens = ['Learn', ' coding', ' today']\n# Example only: real tokenization depends on the tokenizer.",
          [
            [
              [
                "input text",
                "tokenizer",
                "tokens"
              ],
              0,
              "The tokenizer breaks text into model units."
            ],
            [
              [
                "tokens",
                "context limit",
                "model"
              ],
              1,
              "Input and generated tokens use the context budget."
            ],
            [
              [
                "new output",
                "token budget",
                "stop"
              ],
              2,
              "Generation stops at its configured limit or end."
            ]
          ],
          [
            [
              "What transforms text into tokens?",
              "tokenizer",
              "A context window limits the number of?",
              "tokens"
            ],
            [
              "Do all words always map to exactly one token?",
              "no",
              "What can happen when an input exceeds the context limit?",
              "rejection or truncation"
            ]
          ]
        ],
        "choices": [
          [
            [
              "database",
              "tokenizer",
              "browser"
            ],
            [
              "tokens",
              "screens",
              "colors"
            ]
          ],
          [
            [
              "yes",
              "no",
              "always"
            ],
            [
              "rejection or truncation",
              "automatic truth",
              "free storage"
            ]
          ]
        ]
      },
      {
        "title": "Embeddings",
        "category": "Semantic search",
        "entry": [
          "Represent text as vectors for similarity search.",
          "Related text often has embeddings close in vector space.",
          "Generate a vector for each document.",
          "Generate a query vector using the same embedding model.",
          "Related text often has embeddings close in vector space.\nRank by a similarity measure.\n// PYTHON\n# Toy vectors, not real model outputs\nquery = [1,0]\ndoc_a = [0.9,0.1]\ndoc_b = [0,1]",
          [
            [
              [
                "text",
                "embedder",
                "vector"
              ],
              0,
              "Generate a vector for each document."
            ],
            [
              [
                "query",
                "doc A",
                "doc B"
              ],
              1,
              "Generate a query vector using the same embedding model."
            ],
            [
              [
                "similarity",
                "A ranks first",
                "retrieve"
              ],
              2,
              "Rank by a similarity measure."
            ]
          ],
          [
            [
              "Embeddings represent text as?",
              "vectors",
              "Which search can use vector similarity?",
              "semantic search"
            ],
            [
              "Query [1,0] is closer by cosine similarity to [0.9,0.1] or [0,1]?",
              "[0.9,0.1]",
              "Should compared embeddings come from compatible embedding models?",
              "yes"
            ]
          ]
        ],
        "choices": [
          [
            [
              "images only",
              "vectors",
              "HTML tags"
            ],
            [
              "semantic search",
              "CSS layout",
              "DNS lookup"
            ]
          ],
          [
            [
              "[0,1]",
              "[0.9,0.1]",
              "equal"
            ],
            [
              "yes",
              "no",
              "never"
            ]
          ]
        ]
      },
      {
        "title": "Retrieval-Augmented Generation",
        "category": "RAG",
        "entry": [
          "Ground answers in retrieved documents.",
          "Retrieve relevant evidence and pass it to the generator with the question.",
          "Retrieve passages relevant to the user question.",
          "Supply useful retrieved text as context.",
          "Retrieve relevant evidence and pass it to the generator with the question.\nGenerate an answer and cite the supporting evidence.\n// PYTHON\nquestion = 'What is the refund policy?'\ncontext = retrieve(question)\nanswer = generate(question, context)",
          [
            [
              [
                "question",
                "retriever",
                "documents"
              ],
              0,
              "Retrieve passages relevant to the user question."
            ],
            [
              [
                "rank",
                "top passages",
                "context"
              ],
              1,
              "Supply useful retrieved text as context."
            ],
            [
              [
                "LLM",
                "answer",
                "citations"
              ],
              2,
              "Generate an answer and cite the supporting evidence."
            ]
          ],
          [
            [
              "What does the R in RAG stand for?",
              "retrieval",
              "What should a grounded answer use?",
              "evidence"
            ],
            [
              "Which stage finds relevant chunks?",
              "retriever",
              "If documents lack the answer, the model should?",
              "say insufficient evidence"
            ]
          ]
        ],
        "choices": [
          [
            [
              "render",
              "retrieval",
              "rotation"
            ],
            [
              "evidence",
              "random words",
              "font"
            ]
          ],
          [
            [
              "retriever",
              "CSS",
              "calculator"
            ],
            [
              "invent facts",
              "say insufficient evidence",
              "delete files"
            ]
          ]
        ]
      },
      {
        "title": "Structured Outputs",
        "category": "Applied GenAI",
        "entry": [
          "Make machine-readable responses that conform to a schema.",
          "Request a schema, validate the response and handle invalid data.",
          "Specify required fields and types.",
          "Parse and validate the returned data.",
          "Request a schema, validate the response and handle invalid data.\nUse only valid data or ask for a corrected response.\n// PYTHON\nimport json\nresult = json.loads(response)\nassert isinstance(result['score'], int)",
          [
            [
              [
                "prompt",
                "schema",
                "LLM"
              ],
              0,
              "Specify required fields and types."
            ],
            [
              [
                "JSON",
                "parse",
                "validate"
              ],
              1,
              "Parse and validate the returned data."
            ],
            [
              [
                "valid?",
                "yes or retry",
                "use"
              ],
              2,
              "Use only valid data or ask for a corrected response."
            ]
          ],
          [
            [
              "Which format is commonly machine-readable?",
              "JSON",
              "What checks required types and fields?",
              "validation"
            ],
            [
              "If score must be an integer, is 'high' valid?",
              "no",
              "Which Python function parses JSON text?",
              "json.loads"
            ]
          ]
        ],
        "choices": [
          [
            [
              "PNG",
              "JSON",
              "MP3"
            ],
            [
              "validation",
              "rendering",
              "scrolling"
            ]
          ],
          [
            [
              "yes",
              "no",
              "always"
            ],
            [
              "json.loads",
              "print",
              "len"
            ]
          ]
        ]
      },
      {
        "title": "AI Tool Calling",
        "category": "Agentic AI",
        "entry": [
          "Let a model request a defined operation without granting unrestricted authority.",
          "Validate tool arguments, enforce permissions, execute approved calls, return results.",
          "The model selects a declared tool and arguments.",
          "The application validates arguments and permissions.",
          "Validate tool arguments, enforce permissions, execute approved calls, return results.\nReturn the tool result to the model.\n// PYTHON\n# Pseudocode\ncall = model.choose_tool()\nvalidate(call.arguments)\nresult = run_allowed_tool(call)",
          [
            [
              [
                "user goal",
                "model",
                "tool request"
              ],
              0,
              "The model selects a declared tool and arguments."
            ],
            [
              [
                "validate",
                "permissions",
                "execute"
              ],
              1,
              "The application validates arguments and permissions."
            ],
            [
              [
                "tool result",
                "model",
                "answer"
              ],
              2,
              "Return the tool result to the model."
            ]
          ],
          [
            [
              "Who should enforce tool permissions?",
              "application",
              "Before executing arguments, do what?",
              "validate"
            ],
            [
              "After a successful tool call, feed what to the model?",
              "tool result",
              "Should an agent perform sensitive actions without authorization?",
              "no"
            ]
          ]
        ],
        "choices": [
          [
            [
              "application",
              "model alone",
              "CSS"
            ],
            [
              "validate",
              "ignore",
              "publish"
            ]
          ],
          [
            [
              "tool result",
              "API key",
              "private password"
            ],
            [
              "yes",
              "no",
              "always"
            ]
          ]
        ]
      },
      {
        "title": "Model Evaluation",
        "category": "Responsible AI",
        "entry": [
          "Measure whether an AI system works on representative cases.",
          "Define test examples and metrics; compare against expected outcomes and inspect errors.",
          "Run a fixed set of test cases.",
          "Compare predictions with correct outcomes.",
          "Define test examples and metrics; compare against expected outcomes and inspect errors.\nCalculate accuracy and inspect mistakes.\n// PYTHON\ncorrect = 8\ntotal = 10\naccuracy = correct / total",
          [
            [
              [
                "test set",
                "expected",
                "predicted"
              ],
              0,
              "Run a fixed set of test cases."
            ],
            [
              [
                "8 correct",
                "10 total",
                "divide"
              ],
              1,
              "Compare predictions with correct outcomes."
            ],
            [
              [
                "accuracy",
                "0.8",
                "review errors"
              ],
              2,
              "Calculate accuracy and inspect mistakes."
            ]
          ],
          [
            [
              "8 of 10 correct gives what accuracy percentage?",
              "80",
              "What must be available for a labeled test?",
              "expected answers"
            ],
            [
              "Why use held-out test cases?",
              "measure generalization",
              "Should you report failures as well as successes?",
              "yes"
            ]
          ]
        ],
        "choices": [
          [
            [
              "8",
              "80",
              "100"
            ],
            [
              "expected answers",
              "random font",
              "screen color"
            ]
          ],
          [
            [
              "memorize tests",
              "measure generalization",
              "hide errors"
            ],
            [
              "yes",
              "no",
              "never"
            ]
          ]
        ]
      },
      {
        "title": "Multilingual Voice AI",
        "category": "Speech AI",
        "entry": [
          "Connect speech recognition, a language model and speech synthesis.",
          "STT turns audio into text, LLM generates an answer, and TTS speaks it in the chosen language.",
          "Transcribe a spoken question with Saaras.",
          "Generate a lesson using Sarvam 105B.",
          "STT turns audio into text, LLM generates an answer, and TTS speaks it in the chosen language.\nRead the answer with Bulbul.\n// PYTHON\n# NerpuCode pipeline\nSaaras -> Sarvam 105B -> Bulbul",
          [
            [
              [
                "audio",
                "Saaras",
                "text"
              ],
              0,
              "Transcribe a spoken question with Saaras."
            ],
            [
              [
                "text",
                "105B",
                "answer"
              ],
              1,
              "Generate a lesson using Sarvam 105B."
            ],
            [
              [
                "answer",
                "Bulbul",
                "speech"
              ],
              2,
              "Read the answer with Bulbul."
            ]
          ],
          [
            [
              "Which product transcribes speech in NerpuCode?",
              "Saaras",
              "Which generates spoken audio?",
              "Bulbul"
            ],
            [
              "Which product converts a lesson into another language?",
              "Translate",
              "Which product generates lesson text?",
              "Sarvam 105B"
            ]
          ]
        ],
        "choices": [
          [
            [
              "Bulbul",
              "Saaras",
              "Prism"
            ],
            [
              "Bulbul",
              "Vision",
              "Translate"
            ]
          ],
          [
            [
              "Translate",
              "Saaras",
              "Vision"
            ],
            [
              "Sarvam 105B",
              "Bulbul",
              "Dictate"
            ]
          ]
        ]
      },
      {
        "title": "Document Intelligence",
        "category": "Applied AI",
        "entry": [
          "Extract text from a photo and create a grounded study guide.",
          "Document OCR needs review; use extracted text as context instead of guessing missing information.",
          "Send a permitted image to Document AI.",
          "Review the extracted text for errors.",
          "Document OCR needs review; use extracted text as context instead of guessing missing information.\nUse reviewed notes to generate a practice guide.\n// PYTHON\n# Pipeline\nimage -> Document AI -> review text -> practice guide",
          [
            [
              [
                "photo",
                "Vision",
                "OCR"
              ],
              0,
              "Send a permitted image to Document AI."
            ],
            [
              [
                "extracted text",
                "review",
                "correct"
              ],
              1,
              "Review the extracted text for errors."
            ],
            [
              [
                "verified text",
                "Token Factory",
                "guide"
              ],
              2,
              "Use reviewed notes to generate a practice guide."
            ]
          ],
          [
            [
              "Which Sarvam product reads a photo of study notes?",
              "Vision",
              "What should you do with OCR results?",
              "review"
            ],
            [
              "What should the guide be grounded in?",
              "reviewed notes",
              "Which NerpuCode integration generates a practice guide?",
              "Token Factory"
            ]
          ]
        ],
        "choices": [
          [
            [
              "Vision",
              "Bulbul",
              "Saaras"
            ],
            [
              "review",
              "trust blindly",
              "delete input"
            ]
          ],
          [
            [
              "reviewed notes",
              "unrelated data",
              "invented facts"
            ],
            [
              "Token Factory",
              "Bulbul",
              "Saaras"
            ]
          ]
        ]
      }
    ]
  }
};
