// SEO landing pages are generated into dist/ by build.js. Tool interactions
// remain the same first-party app modules used by the homepage.
module.exports = [
  {
      slug: "split-pdf", name: "Split PDF", standaloneTool: true,
      embedUrl: "/split-pdf-tool.html?v=BUILD_ID",
      title: "Split PDF Online for Free – Extract PDF Pages Privately | UseHandy",
      description: "Split a PDF online for free by selecting page ranges. Your document is processed locally in your browser and is never uploaded to UseHandy.",
      h1: "Split PDF files online",
      intro: "Extract the pages you need from a PDF. Choose page ranges and download a new PDF, with all processing kept in your browser.",
      steps: ["Choose a PDF from your device.", "Enter pages or ranges, such as 1-3, 5, 8-10.", "Create and download one PDF for each range you entered."],
      supportedTitle: "Private PDF page extraction",
      supported: "Use comma-separated page numbers and ranges to create separate PDF files. The selected file is read and processed on your device; its contents are not sent to UseHandy. Password-protected PDFs are not supported.",
      faqs: [
        { question: "Is my PDF uploaded?", answer: "No. The PDF is read and processed locally in your browser. UseHandy does not receive the file." },
        { question: "How do I split specific pages?", answer: "Enter comma-separated page numbers or ranges, such as 1-3, 5, 8-10. Each entry becomes its own PDF." },
        { question: "Can I split a password-protected PDF?", answer: "Not currently. Remove the password protection using a trusted tool before selecting the PDF." }
      ],
      related: [{ slug: "merge-pdf", name: "Merge PDF" }, { slug: "compress-pdf", name: "Compress PDF" }]
    },
    {
      slug: "compress-pdf", name: "Compress PDF", standaloneTool: true,
      embedUrl: "/compress-pdf-tool.html?v=BUILD_ID",
      title: "Compress PDF Online for Free – Reduce PDF Size Privately | UseHandy",
      description: "Compress a PDF online for free with adjustable image quality. Your document is processed locally in your browser and is never uploaded to UseHandy.",
      h1: "Compress PDF files online",
      intro: "Reduce PDF file size for sharing or storage. Choose an image quality level and compare the result before keeping it.",
      steps: ["Choose a PDF from your device.", "Select smaller, balanced, or higher image quality.", "Compress and download the new PDF, then compare its size with the original."],
      supportedTitle: "Image-based PDF compression",
      supported: "Pages are rendered as JPEG images and assembled into a new PDF. This can reduce image-heavy documents, but output size varies. Text becomes non-searchable and non-selectable, and vector details may look softer. Your file stays in your browser; password-protected PDFs are not supported.",
      faqs: [
        { question: "Is my PDF uploaded?", answer: "No. The PDF is read and processed locally in your browser. UseHandy does not receive the file." },
        { question: "Will the compressed PDF always be smaller?", answer: "No. Results depend on the source PDF. The tool reports both file sizes; the output can be larger than the original." },
        { question: "Can I search or select text in the compressed PDF?", answer: "No. Compression renders each page as an image, so text is no longer searchable or selectable. Keep your original if you need editable or accessible text." }
      ],
      related: [{ slug: "merge-pdf", name: "Merge PDF" }, { slug: "split-pdf", name: "Split PDF" }]
    },
    {
    slug: "qr-code-generator", toolId: "qr", name: "QR Code Generator",
    title: "Free QR Code Generator Online – UseHandy",
    description: "Create free QR codes online with UseHandy. Generate QR codes for URLs, text, Wi-Fi, email, and phone numbers. Download or share your QR codes instantly.",
    h1: "Free QR Code Generator",
    intro: "Create a QR code from a link, message, Wi-Fi network, email address, or phone number. Generate and download it in your browser.",
    steps: ["Choose a QR code type and enter its details.", "Select the colors and generate your QR code.", "Download the image or copy it to share."],
    supportedTitle: "QR code types you can create",
    supported: "Create QR codes for text or URLs, Wi-Fi network details, email addresses, and phone numbers. Check the generated code with a QR scanner before printing or sharing it.",
    faqs: [
      { question: "Is this QR code generator free?", answer: "Yes. You can create and download QR code images for free in your browser." },
      { question: "Does the QR code expire?", answer: "The generated QR code contains the information you entered. It does not depend on a Handy account or a redirect service." }
    ],
    related: [{ slug: "qr-code-scanner", name: "QR Code Scanner" }, { slug: "password-generator", name: "Password Generator" }]
  },
  {
    slug: "qr-code-scanner", toolId: "qr", mode: "scan", name: "QR Code Scanner",
    title: "Free QR Code Scanner Online – UseHandy",
    description: "Scan QR codes online for free with UseHandy. Upload an image or use your device camera to read a QR code privately in your browser.",
    h1: "Free QR Code Scanner",
    intro: "Read a QR code by uploading an image or using your camera. Scanning happens in the Handy tool in your browser.",
    steps: ["Allow camera access or choose an image containing a QR code.", "Hold the code inside the camera frame, or wait for the image scan.", "Review the decoded text or link before opening it."],
    supportedTitle: "Ways to scan a QR code",
    supported: "Use a camera on a supported device or upload a QR image. The scanner displays the decoded content so you can review it first.",
    faqs: [
      { question: "Do I have to allow camera access?", answer: "No. You can scan an image file instead. Camera access is optional and can be changed in your browser settings." },
      { question: "Does scanning open the link automatically?", answer: "The scanner shows the decoded result so you can review it before deciding whether to open it." }
    ],
    related: [{ slug: "qr-code-generator", name: "QR Code Generator" }, { slug: "color-converter", name: "Color Converter" }]
  },
  {
    slug: "calculator", toolId: "calculator", name: "Calculator",
    title: "Free Online Calculator – UseHandy",
    description: "Use Handy's free online calculator for everyday arithmetic, percentages, and quick calculations. Works in your browser on desktop and mobile.",
    h1: "Free Online Calculator",
    intro: "Do everyday calculations with a simple browser-based calculator. Use the keypad or your keyboard and review recent calculations on your device.",
    steps: ["Enter a number with the keypad or keyboard.", "Choose an operation and enter the next number.", "Press equals to see the result; use clear to start again."],
    supportedTitle: "Everyday calculations",
    supported: "Add, subtract, multiply, divide, change a number's sign, and calculate percentages. The calculator also includes a searchable recent-calculation history on your device.",
    faqs: [
      { question: "Can I use the calculator on my phone?", answer: "Yes. The calculator is designed to work in current mobile and desktop browsers." },
      { question: "Where is calculation history stored?", answer: "Recent calculations are stored in your browser on this device. You can clear the history from the calculator." }
    ],
    related: [{ slug: "bill-splitter", name: "Bill Splitter" }, { slug: "unit-converter", name: "Unit Converter" }]
  },
  {
    slug: "unit-converter", toolId: "unit-converter", name: "Unit Converter",
    title: "Free Online Unit Converter – UseHandy",
    description: "Convert common measurements with Handy's free unit converter. Compare supported units for length, weight, temperature, and more in your browser.",
    h1: "Free Online Unit Converter",
    intro: "Convert a measurement from one unit to another and see the result as you work. Handy keeps your conversion controls together in one tool.",
    steps: ["Choose a measurement category.", "Select the starting and target units.", "Enter a value to see its converted result."],
    supportedTitle: "Measurement conversions",
    supported: "The converter provides common measurement categories and units. Choose a category in the tool to see its available conversions.",
    faqs: [
      { question: "How do I convert a measurement?", answer: "Select the category and units, then enter the value you want to convert." },
      { question: "Can I use this on mobile?", answer: "Yes. The unit converter works in a mobile or desktop browser." }
    ],
    related: [{ slug: "calculator", name: "Calculator" }, { slug: "recipe-scaler", name: "Recipe Scaler" }]
  },
  {
    slug: "bill-splitter", toolId: "bill-splitter", name: "Bill Splitter",
    title: "Free Bill Splitter with Tax and Tip – UseHandy",
    description: "Split a bill between people with tax and tip using Handy's free bill splitter. Adjust each person's share and calculate totals in your browser.",
    h1: "Free Bill Splitter",
    intro: "Work out a fair share of a group bill. Add tax and tip, choose the number of people, and see how rounding is handled.",
    steps: ["Enter the bill subtotal and tax or tip rates.", "Set the number of people sharing the bill.", "Review each share and adjust custom amounts if needed."],
    supportedTitle: "Split bills with tax, tip, and custom shares",
    supported: "Calculate a per-person share with tax and tip, or use the custom split controls. Any leftover cents are distributed one at a time.",
    faqs: [
      { question: "Can I include tax and tip?", answer: "Yes. Enter tax and tip percentages and the tool adds them to the subtotal before splitting." },
      { question: "How are leftover cents handled?", answer: "The tool shares leftover cents one at a time so the displayed shares add up to the total." }
    ],
    related: [{ slug: "calculator", name: "Calculator" }, { slug: "currency-converter", name: "Currency Converter" }]
  },
  {
    slug: "recipe-scaler", toolId: "recipe-scaler", name: "Recipe Scaler",
    title: "Free Recipe Scaler – Adjust Ingredient Portions | UseHandy",
    description: "Scale recipe ingredient amounts up or down with Handy's free recipe scaler. Change the serving count and get adjusted quantities in your browser.",
    h1: "Free Recipe Scaler",
    intro: "Adjust ingredient quantities when you need more or fewer servings. Enter your recipe amounts and choose the original and target serving counts.",
    steps: ["Enter an ingredient and its original quantity.", "Set the recipe's original servings and the servings you need.", "Read the scaled ingredient amounts and copy them into your recipe."],
    supportedTitle: "Scale ingredients by serving count",
    supported: "The scaler multiplies each ingredient quantity by the ratio between target servings and original servings. Review results before cooking, especially for seasoning.",
    faqs: [
      { question: "How does recipe scaling work?", answer: "Ingredient quantities are adjusted in proportion to the new serving count." },
      { question: "Can every ingredient be scaled exactly?", answer: "Some ingredients, especially seasonings, may need taste-based adjustment. Use the calculated amount as a starting point." }
    ],
    related: [{ slug: "unit-converter", name: "Unit Converter" }, { slug: "calculator", name: "Calculator" }]
  },
  {
    slug: "timer", toolId: "timer", name: "Timer and Stopwatch",
    title: "Free Online Timer and Stopwatch – UseHandy",
    description: "Set a free online countdown timer or use a stopwatch with Handy. Keep track of study sessions, cooking, workouts, and everyday tasks.",
    h1: "Free Online Timer and Stopwatch",
    intro: "Use one browser tool for a countdown or stopwatch. Set a duration for a task or measure elapsed time with start, pause, and reset controls.",
    steps: ["Choose countdown or stopwatch mode.", "Set a duration if using the countdown.", "Start the clock, then pause or reset when needed."],
    supportedTitle: "Countdown and elapsed time",
    supported: "Use a countdown for a set amount of time or a stopwatch to measure elapsed time. Keep the page open while timing a task.",
    faqs: [
      { question: "Can the timer run in the background?", answer: "For reliable timing, keep the page open and your device awake. Browser and device power settings can affect background activity." },
      { question: "Is the timer free?", answer: "Yes. The timer and stopwatch are free to use in your browser." }
    ],
    related: [{ slug: "world-clock", name: "World Clock" }, { slug: "calculator", name: "Calculator" }]
  },
  {
    slug: "world-clock", toolId: "world-clock", name: "World Clock",
    title: "Free World Clock and Time Zone Tool – UseHandy",
    description: "Check local times in cities around the world with Handy's free world clock. Compare time zones and plan a convenient meeting time.",
    h1: "Free World Clock",
    intro: "Compare the current time across selected cities and check time-zone differences when planning across regions.",
    steps: ["Search for a city or time zone.", "Add the places you want to compare.", "Review their local times and use the meeting planner when needed."],
    supportedTitle: "Compare cities and plan across time zones",
    supported: "Add multiple locations to compare local times. Time-zone rules can change, so confirm important event times with your calendar invite.",
    faqs: [
      { question: "Does the world clock update for daylight saving time?", answer: "The tool uses your browser's time-zone data for displayed locations. Rules can change, so verify critical schedules with an official calendar." },
      { question: "Can I compare more than one city?", answer: "Yes. Add locations to view their local times together." }
    ],
    related: [{ slug: "timer", name: "Timer and Stopwatch" }, { slug: "currency-converter", name: "Currency Converter" }]
  },
  {
    slug: "currency-converter", toolId: "currency", name: "Currency Converter",
    title: "Free Currency Converter and Exchange Rates – UseHandy",
    description: "Convert between supported currencies with Handy's free currency converter. View available exchange rates and refresh them in your browser.",
    h1: "Free Currency Converter",
    intro: "Convert an amount between currencies and check when a rate was last refreshed. Exchange rates are informational and may differ from rates offered by a provider.",
    steps: ["Choose the currencies to convert between.", "Enter an amount in the first currency.", "Review the converted amount and rate status."],
    supportedTitle: "Currency conversion and rate information",
    supported: "The converter uses the available rate feed and may show cached rates when offline. Confirm current rates and fees with your bank or exchange provider before a transaction.",
    faqs: [
      { question: "Are these guaranteed transaction rates?", answer: "No. Displayed rates are informational and may not include provider fees or the rate used for an actual transaction." },
      { question: "Can I use saved rates offline?", answer: "The tool can show cached data when a network refresh is unavailable. Check the displayed rate status and timestamp." }
    ],
    related: [{ slug: "world-clock", name: "World Clock" }, { slug: "bill-splitter", name: "Bill Splitter" }]
  },
  {
    slug: "password-generator", toolId: "password", name: "Password Generator",
    title: "Free Secure Password Generator – UseHandy",
    description: "Generate a random password in your browser with Handy's free password generator. Choose its length and whether to include numbers and symbols.",
    h1: "Free Password Generator",
    intro: "Create a random password locally in your browser. Choose a length and character options, then copy it to your password manager.",
    steps: ["Choose a password length.", "Select whether to include numbers and symbols.", "Generate a password and copy it to a password manager."],
    supportedTitle: "Choose length and character types",
    supported: "Set a length from 8 to 64 characters and choose whether to include uppercase letters, numbers, and symbols. Generated passwords are not saved by the tool.",
    faqs: [
      { question: "Are passwords sent to a server?", answer: "The password is generated in your browser and the tool does not save it. Copy it directly into a trusted password manager." },
      { question: "What makes a strong password?", answer: "Use a long, unique password for each account and store it in a password manager. Never share passwords with anyone." }
    ],
    related: [{ slug: "qr-code-generator", name: "QR Code Generator" }, { slug: "color-converter", name: "Color Converter" }]
  },
  {
    slug: "color-converter", toolId: "color", name: "Color Converter",
    title: "Free HEX to RGB, HSL and CMYK Color Converter – UseHandy",
    description: "Convert HEX colors to RGB, HSL, and CMYK values with Handy's free color converter. Preview a color and copy its code in your browser.",
    h1: "Free Color Converter",
    intro: "Enter a six-digit HEX color to view its RGB, HSL, and CMYK values, preview the color, and copy its HEX code.",
    steps: ["Enter a six-digit HEX color, with or without the # sign.", "Review the color preview and converted values.", "Copy the HEX value for use in a design or stylesheet."],
    supportedTitle: "HEX, RGB, HSL, and CMYK",
    supported: "Convert a six-digit HEX color into RGB, HSL, and CMYK representations. Color appearance may vary by screen and color profile.",
    faqs: [
      { question: "Which color input does this tool accept?", answer: "Enter a six-digit HEX color such as #7559e8." },
      { question: "Can I copy the converted values?", answer: "The tool provides a button to copy the HEX value. You can select and copy the other displayed values." }
    ],
    related: [{ slug: "qr-code-generator", name: "QR Code Generator" }, { slug: "password-generator", name: "Password Generator" }]
  },
  {
    slug: "merge-pdf", name: "Merge PDF", interactiveMarkupPath: "merge-pdf.html",
    title: "Merge PDF Files Online for Free – UseHandy",
    description: "Merge PDF files online for free with UseHandy. Reorder your files and combine them privately in your browser without uploading them.",
    h1: "Merge PDF files online",
    intro: "Combine multiple PDF documents into one file. Arrange their order, merge them in your browser, and download the result without uploading your documents.",
    steps: ["Choose or drop at least two PDF files.", "Use the arrows to arrange the files in the order you want.", "Select Merge PDFs, then download your combined document."],
    supportedTitle: "Combine PDF files privately",
    supported: "Merge up to 20 PDF files with a combined size of 100 MB. Pages are copied in file order, and your PDF documents are processed locally in your browser.",
    faqs: [
      { question: "Are my PDF files uploaded?", answer: "No. Handy processes the selected PDF files in your browser. The files are not uploaded to Handy." },
      { question: "Can I change the order before merging?", answer: "Yes. Use the up and down controls beside each file to choose the order of the merged pages." },
      { question: "Why will a PDF not merge?", answer: "The file may be damaged, password-protected, or not a valid PDF. Try an unprotected PDF file." }
    ],
    related: [{ slug: "split-pdf", name: "Split PDF" }, { slug: "compress-pdf", name: "Compress PDF" }]
  },
  {
    slug: "travel-kit", name: "Travel Kit", embedPath: "/#travelKit", embedHeight: 900,
    title: "Travel Kit Planner and Trip Organizer – UseHandy",
    description: "Organize trip details in one place with UseHandy's Travel Kit. Keep dates, packing lists, itinerary notes, time zones, currency, and budgets together.",
    h1: "Travel Kit: Plan and organize your trip",
    intro: "Bring practical trip details together in one workspace, from destination and dates to packing checklists, itinerary, and budget.",
    steps: ["Create a trip and add its destination and travel dates.", "Add checklist items, notes, timeline events, and a budget.", "Use the trip tools to check destination time or currency."],
    supportedTitle: "What you can organize",
    supported: "Travel Kit includes trip details, packing checklists, itinerary notes, timeline events, expense tracking, destination time and currency shortcuts, and trip sharing controls. Signed-out trips stay separate from account trips until you choose to import them.",
    faqs: [
      { question: "Can I use Travel Kit without an account?", answer: "Yes. You can save trips on this device. Signing in enables account sync, and Handy asks before importing trips saved while signed out." },
      { question: "Can I share a trip?", answer: "Travel Kit offers sharing options. Review the included trip details before creating or sending a share link." }
    ],
    related: [{ slug: "world-clock", name: "World Clock" }, { slug: "currency-converter", name: "Currency Converter" }, { slug: "qr-code-generator", name: "QR Code Generator" }]
  },
  {
    slug: "learn", name: "Learn", embedPath: "/#learn", embedHeight: 760,
    title: "Helpful Guides for Everyday Tools – UseHandy",
    description: "Explore UseHandy guides for practical everyday tasks, travel planning, calculations, and using Handy's free online tools.",
    h1: "Helpful guides for everyday tasks",
    intro: "Find practical tips and step-by-step help for making the most of Handy's everyday tools and planning features.",
    steps: ["Browse the guides section in the interactive panel.", "Choose a topic that matches what you want to do.", "Follow the steps and open a related tool when you are ready."],
    supportedTitle: "Guides and practical tips",
    supported: "The Learn section provides short guidance on common tasks and links to relevant Handy tools. Tool links open the interactive tool so you can try the steps as you read.",
    faqs: [
      { question: "Are the guides free to read?", answer: "Yes. Handy's guides and everyday tools are available to browse for free." },
      { question: "Can I use a tool from a guide?", answer: "Yes. Guides can point you to related tools such as the calculator, bill splitter, or trip planner." }
    ],
    related: [{ slug: "travel-kit", name: "Travel Kit" }, { slug: "calculator", name: "Calculator" }, { slug: "bill-splitter", name: "Bill Splitter" }]
  },
  {
    slug: "about", name: "About Handy", embedPath: "/#about", embedHeight: 850,
    title: "About UseHandy – Everyday Tools in One Place",
    description: "Learn about UseHandy, a collection of practical browser-based tools for calculations, planning, travel, and everyday tasks.",
    h1: "About UseHandy",
    intro: "Handy brings practical tools for calculations, planning, travel, and everyday tasks together in one easy-to-use website.",
    steps: ["Browse the tools for a task you want to complete.", "Use the tool on this device without creating an account for core features.", "Choose whether to sign in when you want account sync or trip links."],
    supportedTitle: "Tools for everyday life",
    supported: "UseHandy includes calculators, converters, a bill splitter, recipe scaler, timer, world clock, currency tool, QR tools, and Travel Kit. Many tools work without an account.",
    faqs: [
      { question: "Do I need an account to use Handy?", answer: "Core tools work without an account. Signing in is used for features such as syncing selected settings and managing trip links." },
      { question: "Where can I read about data and privacy?", answer: "Visit the dedicated Privacy page for an overview and controls, or open the detailed privacy panel in Handy." }
    ],
    related: [{ slug: "privacy", name: "Privacy" }, { slug: "learn", name: "Learn" }, { slug: "feedback", name: "Feedback" }]
  },
  {
    slug: "privacy", name: "Privacy", embedPath: "/#about", embedHeight: 900,
    title: "Privacy and Data Controls – UseHandy",
    description: "Read how UseHandy handles local tool data, optional account sync, QR scans, currency requests, and your privacy controls.",
    h1: "UseHandy Privacy and Data Controls",
    intro: "Understand what Handy stores in your browser, what changes when you choose account sync, and how to clear local Handy data.",
    steps: ["Review the privacy information below and in the detailed panel.", "Use the local-data controls on this device if you want to clear Handy data.", "Sign in and enable sync only when you choose to back up supported settings or trips."],
    supportedTitle: "How Handy handles data",
    supported: "Tool preferences, recent items, timer and currency settings, saved QR templates, calculator history, QR text, and recent scans may be stored in this browser. If you sign in and enable sync, selected trips and backed-up settings are associated with your account. QR images, camera frames, and PDF merges are processed on this device; PDF files are not uploaded to Handy. Currency exchange requests rates from open.er-api.com. Public pages display a 320 by 50 Adsterra banner loaded from bauval.org; the provider may receive your IP address, browser and device details, and page URL, and may use cookies or similar technologies under its own privacy policy. Open the detailed privacy panel below for the full list and clear-data controls.",
    faqs: [
      { question: "Are QR images or camera frames uploaded?", answer: "QR images and camera frames are processed on your device. Camera access begins only after you choose to start the scanner." },
      { question: "Does clearing local data delete synced account data?", answer: "No. Clearing local browser data does not delete copies already stored with your signed-in account." }
    ],
    related: [{ slug: "about", name: "About UseHandy" }, { slug: "feedback", name: "Feedback" }]
  },
  {
    slug: "feedback", name: "Feedback", embedPath: "/#feedback", embedHeight: 780,
    title: "Send Feedback to UseHandy",
    description: "Share feedback about UseHandy, report a problem, request an improvement, or tell us what worked well.",
    h1: "Share feedback about UseHandy",
    intro: "Your feedback can help improve Handy. Use the form below to rate your experience and describe a problem, idea, or success.",
    steps: ["Choose a rating and feedback category.", "Describe what happened or what you would like to see improved.", "Sign in to submit feedback to your Handy account."],
    supportedTitle: "What feedback can include",
    supported: "Use the form for bug reports, feature ideas, accessibility feedback, or a note about something that worked well. Avoid including passwords, payment details, or other sensitive information.",
    faqs: [
      { question: "Do I need to sign in to send feedback?", answer: "The feedback form asks you to sign in before submitting feedback to your Handy account." },
      { question: "What should I include in a bug report?", answer: "Describe what you expected, what happened, and the general steps to reproduce it. Do not include passwords or private account details." }
    ],
    related: [{ slug: "about", name: "About UseHandy" }, { slug: "privacy", name: "Privacy" }]
  }
];
