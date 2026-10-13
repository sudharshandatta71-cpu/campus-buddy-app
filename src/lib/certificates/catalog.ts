/**
 * Certifications from official providers. Links go to each provider's own page.
 * cost: "free" = free course and free certificate · "audit" = free to learn, certificate/exam is paid · "paid".
 */
export type CertCost = "free" | "audit" | "paid";
export type Cert = {
  title: string;
  provider: string;
  domain: string;
  category: CertCategory;
  cost: CertCost;
  level: "Beginner" | "Intermediate" | "Advanced";
  duration: string;
  about: string;
  url: string;
};

export const CERT_CATEGORIES = [
  "Programming & DSA",
  "Web Development",
  "Data Science & AI",
  "Cloud & DevOps",
  "Cybersecurity",
  "Networking",
  "Databases",
  "Core Engineering",
  "Business, Finance & Job Sims",
  "Design & Marketing",
  "Soft Skills & Career",
] as const;
export type CertCategory = (typeof CERT_CATEGORIES)[number];

const c = (
  title: string,
  provider: string,
  domain: string,
  category: CertCategory,
  cost: CertCost,
  level: Cert["level"],
  duration: string,
  about: string,
  url: string,
): Cert => ({ title, provider, domain, category, cost, level, duration, about, url });

const swayam = (q: string) => `https://swayam.gov.in/explorer?searchText=${encodeURIComponent(q)}`;
const udemy = (q: string) => `https://www.udemy.com/courses/search/?q=${encodeURIComponent(q)}&sort=highest-rated`;
const coursera = (q: string) => `https://www.coursera.org/search?query=${encodeURIComponent(q)}`;

export const CERTIFICATES: Cert[] = [
  // ── NPTEL / SWAYAM (free to learn; proctored exam fee for the certificate) ──
  c("Programming in Java", "NPTEL · SWAYAM", "nptel.ac.in", "Programming & DSA", "audit", "Beginner", "12 weeks", "IIT Kharagpur's popular Java course with an optional proctored certificate exam.", swayam("Programming in Java")),
  c("The Joy of Computing using Python", "NPTEL · SWAYAM", "nptel.ac.in", "Programming & DSA", "audit", "Beginner", "12 weeks", "A fun first course in Python programming from IIT Ropar.", swayam("Joy of Computing using Python")),
  c("Data Structures and Algorithms using Python", "NPTEL · SWAYAM", "nptel.ac.in", "Programming & DSA", "audit", "Intermediate", "8 weeks", "Core data structures and algorithm design taught by CMI faculty.", swayam("Data Structures and Algorithms using Python")),
  c("Problem Solving through Programming in C", "NPTEL · SWAYAM", "nptel.ac.in", "Programming & DSA", "audit", "Beginner", "12 weeks", "C programming fundamentals and problem solving for first-year students.", swayam("Problem Solving through Programming in C")),
  c("Design and Analysis of Algorithms", "NPTEL · SWAYAM", "nptel.ac.in", "Programming & DSA", "audit", "Advanced", "8 weeks", "Algorithm design paradigms, complexity and graph algorithms.", swayam("Design and Analysis of Algorithms")),
  c("Introduction to Machine Learning", "NPTEL · SWAYAM", "nptel.ac.in", "Data Science & AI", "audit", "Intermediate", "12 weeks", "IIT Madras's foundational ML course: regression, classification, SVMs, neural nets.", swayam("Introduction to Machine Learning")),
  c("Deep Learning", "NPTEL · SWAYAM", "nptel.ac.in", "Data Science & AI", "audit", "Advanced", "12 weeks", "Neural networks, CNNs, RNNs and optimisation from IIT faculty.", swayam("Deep Learning")),
  c("Data Science for Engineers", "NPTEL · SWAYAM", "nptel.ac.in", "Data Science & AI", "audit", "Beginner", "8 weeks", "Linear algebra, statistics and R for data science.", swayam("Data Science for Engineers")),
  c("Cloud Computing", "NPTEL · SWAYAM", "nptel.ac.in", "Cloud & DevOps", "audit", "Intermediate", "12 weeks", "Cloud service models, virtualisation and distributed systems.", swayam("Cloud Computing")),
  c("Database Management System", "NPTEL · SWAYAM", "nptel.ac.in", "Databases", "audit", "Intermediate", "8 weeks", "Relational model, SQL, normalisation and transactions.", swayam("Database Management System")),
  c("Computer Networks and Internet Protocol", "NPTEL · SWAYAM", "nptel.ac.in", "Networking", "audit", "Intermediate", "12 weeks", "TCP/IP, routing, transport protocols and network security basics.", swayam("Computer Networks and Internet Protocol")),
  c("Operating System Fundamentals", "NPTEL · SWAYAM", "nptel.ac.in", "Core Engineering", "audit", "Intermediate", "12 weeks", "Processes, scheduling, memory management and file systems.", swayam("Operating System Fundamentals")),
  c("Ethical Hacking", "NPTEL · SWAYAM", "nptel.ac.in", "Cybersecurity", "audit", "Intermediate", "12 weeks", "Network attacks, cryptography and penetration testing basics.", swayam("Ethical Hacking")),
  c("Basic Electrical Circuits", "NPTEL · SWAYAM", "nptel.ac.in", "Core Engineering", "audit", "Beginner", "12 weeks", "Circuit analysis fundamentals for EEE/ECE students.", swayam("Basic Electrical Circuits")),
  c("Digital Circuits", "NPTEL · SWAYAM", "nptel.ac.in", "Core Engineering", "audit", "Beginner", "12 weeks", "Logic gates, combinational and sequential circuits.", swayam("Digital Circuits")),
  c("Engineering Thermodynamics", "NPTEL · SWAYAM", "nptel.ac.in", "Core Engineering", "audit", "Intermediate", "12 weeks", "Laws of thermodynamics and their engineering applications.", swayam("Engineering Thermodynamics")),
  c("Strength of Materials", "NPTEL · SWAYAM", "nptel.ac.in", "Core Engineering", "audit", "Intermediate", "12 weeks", "Stress, strain, bending and torsion for mechanical and civil engineers.", swayam("Strength of Materials")),
  c("Soft Skills", "NPTEL · SWAYAM", "nptel.ac.in", "Soft Skills & Career", "audit", "Beginner", "12 weeks", "Communication, presentation and interpersonal skills for engineers.", swayam("Soft Skills")),
  c("Developing Soft Skills and Personality", "NPTEL · SWAYAM", "nptel.ac.in", "Soft Skills & Career", "audit", "Beginner", "8 weeks", "Self-awareness, teamwork, time management and leadership.", swayam("Developing Soft Skills and Personality")),

  // ── Cisco Networking Academy ──
  c("Introduction to Cybersecurity", "Cisco Networking Academy", "netacad.com", "Cybersecurity", "free", "Beginner", "6 hours", "How to stay safe online and the basics of cyber threats — with a Cisco badge.", "https://www.netacad.com/courses/introduction-to-cybersecurity"),
  c("Networking Basics", "Cisco Networking Academy", "netacad.com", "Networking", "free", "Beginner", "22 hours", "How networks work, IP addressing and home network setup.", "https://www.netacad.com/courses/networking-basics"),
  c("Python Essentials 1", "Cisco Networking Academy", "netacad.com", "Programming & DSA", "free", "Beginner", "30 hours", "Python fundamentals aligned to the PCEP certification (with OpenEDG).", "https://www.netacad.com/courses/python-essentials-1"),
  c("Python Essentials 2", "Cisco Networking Academy", "netacad.com", "Programming & DSA", "free", "Intermediate", "40 hours", "Modules, OOP, exceptions and files — aligned to PCAP.", "https://www.netacad.com/courses/python-essentials-2"),
  c("Introduction to Data Science", "Cisco Networking Academy", "netacad.com", "Data Science & AI", "free", "Beginner", "6 hours", "What data science is and how data drives decisions.", "https://www.netacad.com/courses/introduction-data-science"),
  c("Cisco Certified Network Associate (CCNA)", "Cisco", "cisco.com", "Networking", "paid", "Intermediate", "Exam", "The industry-standard networking certification: routing, switching, security, automation.", "https://www.cisco.com/site/us/en/learn/training-certifications/certifications/enterprise/ccna/index.html"),
  c("Cisco Networking Academy — all courses", "Cisco Networking Academy", "netacad.com", "Networking", "free", "Beginner", "Self-paced", "Browse every free Cisco course: Linux, IoT, cybersecurity, programming and more.", "https://www.netacad.com/catalogs/learn"),

  // ── Google ──
  c("Google Data Analytics Professional Certificate", "Google · Coursera", "grow.google", "Data Science & AI", "paid", "Beginner", "6 months", "Spreadsheets, SQL, Tableau and R — a job-ready analytics credential.", "https://www.coursera.org/professional-certificates/google-data-analytics"),
  c("Google IT Support Professional Certificate", "Google · Coursera", "grow.google", "Networking", "paid", "Beginner", "6 months", "Troubleshooting, networking, OS, system administration and security.", "https://www.coursera.org/professional-certificates/google-it-support"),
  c("Google Cybersecurity Professional Certificate", "Google · Coursera", "grow.google", "Cybersecurity", "paid", "Beginner", "6 months", "Python, Linux, SQL, SIEM tools and incident response.", "https://www.coursera.org/professional-certificates/google-cybersecurity"),
  c("Google UX Design Professional Certificate", "Google · Coursera", "grow.google", "Design & Marketing", "paid", "Beginner", "6 months", "User research, wireframes and prototypes in Figma.", "https://www.coursera.org/professional-certificates/google-ux-design"),
  c("Google Project Management Professional Certificate", "Google · Coursera", "grow.google", "Soft Skills & Career", "paid", "Beginner", "6 months", "Agile, Scrum and traditional project management.", "https://www.coursera.org/professional-certificates/google-project-management"),
  c("Google Digital Marketing & E-commerce", "Google · Coursera", "grow.google", "Design & Marketing", "paid", "Beginner", "6 months", "SEO, SEM, email marketing and online stores.", "https://www.coursera.org/professional-certificates/google-digital-marketing-ecommerce"),
  c("Google Career Certificates — all", "Google", "grow.google", "Soft Skills & Career", "paid", "Beginner", "3–6 months", "All of Google's career certificates (some offer scholarships in India).", "https://grow.google/certificates/"),
  c("Google Cloud Skills Boost", "Google Cloud", "skills.google", "Cloud & DevOps", "free", "Beginner", "Self-paced", "Hands-on labs and skill badges for Google Cloud — many are free.", "https://www.skills.google/"),
  c("Google Cloud Associate Cloud Engineer", "Google Cloud", "cloud.google.com", "Cloud & DevOps", "paid", "Intermediate", "Exam", "Deploy and manage applications on Google Cloud.", "https://cloud.google.com/learn/certification/cloud-engineer"),
  c("Machine Learning Crash Course", "Google for Developers", "developers.google.com", "Data Science & AI", "free", "Beginner", "15 hours", "Google's fast-paced, practical introduction to machine learning.", "https://developers.google.com/machine-learning/crash-course"),
  c("Google Skillshop (Ads & Analytics)", "Google", "skillshop.withgoogle.com", "Design & Marketing", "free", "Beginner", "Self-paced", "Free Google Ads and Google Analytics certifications.", "https://skillshop.withgoogle.com/"),

  // ── Microsoft ──
  c("Azure Fundamentals (AZ-900)", "Microsoft", "learn.microsoft.com", "Cloud & DevOps", "audit", "Beginner", "Exam", "Cloud concepts and core Azure services — free learning path, paid exam.", "https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/"),
  c("Azure AI Fundamentals (AI-900)", "Microsoft", "learn.microsoft.com", "Data Science & AI", "audit", "Beginner", "Exam", "AI workloads, machine learning and generative AI on Azure.", "https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-fundamentals/"),
  c("Azure Data Fundamentals (DP-900)", "Microsoft", "learn.microsoft.com", "Databases", "audit", "Beginner", "Exam", "Relational and non-relational data, analytics on Azure.", "https://learn.microsoft.com/en-us/credentials/certifications/azure-data-fundamentals/"),
  c("Security, Compliance & Identity Fundamentals (SC-900)", "Microsoft", "learn.microsoft.com", "Cybersecurity", "audit", "Beginner", "Exam", "Zero Trust, identity and Microsoft security solutions.", "https://learn.microsoft.com/en-us/credentials/certifications/security-compliance-and-identity-fundamentals/"),
  c("Power BI Data Analyst (PL-300)", "Microsoft", "learn.microsoft.com", "Data Science & AI", "audit", "Intermediate", "Exam", "Model, visualise and analyse data with Power BI.", "https://learn.microsoft.com/en-us/credentials/certifications/data-analyst-associate/"),
  c("Azure Developer Associate (AZ-204)", "Microsoft", "learn.microsoft.com", "Cloud & DevOps", "audit", "Intermediate", "Exam", "Build and deploy cloud apps and services on Azure.", "https://learn.microsoft.com/en-us/credentials/certifications/azure-developer/"),
  c("Microsoft Applied Skills", "Microsoft", "learn.microsoft.com", "Cloud & DevOps", "free", "Intermediate", "Self-paced", "Free, lab-based credentials that prove specific real-world skills.", "https://learn.microsoft.com/en-us/credentials/applied-skills/"),
  c("Microsoft Learn — free training", "Microsoft", "learn.microsoft.com", "Programming & DSA", "free", "Beginner", "Self-paced", "Thousands of free modules on C#, Python, Azure, AI and more.", "https://learn.microsoft.com/en-us/training/"),

  // ── Amazon / AWS ──
  c("AWS Certified Cloud Practitioner", "Amazon Web Services", "aws.amazon.com", "Cloud & DevOps", "paid", "Beginner", "Exam", "The entry-level AWS certification covering cloud concepts and services.", "https://aws.amazon.com/certification/certified-cloud-practitioner/"),
  c("AWS Certified Solutions Architect – Associate", "Amazon Web Services", "aws.amazon.com", "Cloud & DevOps", "paid", "Intermediate", "Exam", "Design resilient, cost-optimised architectures on AWS.", "https://aws.amazon.com/certification/certified-solutions-architect-associate/"),
  c("AWS Certified Developer – Associate", "Amazon Web Services", "aws.amazon.com", "Cloud & DevOps", "paid", "Intermediate", "Exam", "Develop, deploy and debug cloud applications on AWS.", "https://aws.amazon.com/certification/certified-developer-associate/"),
  c("AWS Certified AI Practitioner", "Amazon Web Services", "aws.amazon.com", "Data Science & AI", "paid", "Beginner", "Exam", "AI, ML and generative AI concepts and AWS services.", "https://aws.amazon.com/certification/certified-ai-practitioner/"),
  c("AWS Skill Builder", "Amazon Web Services", "skillbuilder.aws", "Cloud & DevOps", "free", "Beginner", "Self-paced", "600+ free digital courses on AWS with completion badges.", "https://skillbuilder.aws/"),
  c("AWS Educate", "Amazon Web Services", "aws.amazon.com", "Cloud & DevOps", "free", "Beginner", "Self-paced", "Free cloud learning for students — no credit card needed.", "https://aws.amazon.com/education/awseducate/"),

  // ── Virtual job simulations (Forage) ──
  c("JPMorgan Chase Software Engineering Job Simulation", "JPMorgan Chase · Forage", "theforage.com", "Business, Finance & Job Sims", "free", "Beginner", "4–5 hours", "Java, Spring Boot, Kafka and REST API tasks from JPMorgan's tech teams — free certificate.", "https://www.theforage.com/simulations/jpmorgan/advanced-software-engineering-r0fm"),
  c("Goldman Sachs Risk Job Simulation", "Goldman Sachs · Forage", "theforage.com", "Business, Finance & Job Sims", "free", "Beginner", "30–60 min", "Short risk-management tasks from Goldman Sachs with a free certificate.", "https://www.theforage.com/simulations/goldman-sachs/risk-ljdz"),
  c("Forage — all job simulations", "Forage", "theforage.com", "Business, Finance & Job Sims", "free", "Beginner", "Self-paced", "Free virtual internships from JPMorgan, Tata, Deloitte, Accenture, BCG and more.", "https://www.theforage.com/simulations"),
  c("Tata GenAI-Powered Data Analytics Job Simulation", "Tata Group · Forage", "theforage.com", "Business, Finance & Job Sims", "free", "Intermediate", "3–4 hours", "Use AI tools for data analysis and risk modelling at Tata.", "https://www.theforage.com/simulations/tata/data-analytics-t3zr"),
  c("Mastercard Cybersecurity Job Simulation", "Mastercard · Forage", "theforage.com", "Cybersecurity", "free", "Beginner", "1–2 hours", "Spot phishing threats and design security awareness training.", "https://www.theforage.com/simulations/mastercard/cybersecurity-t8ye"),
  c("Commonwealth Bank Software Engineering Job Simulation", "Commonwealth Bank · Forage", "theforage.com", "Business, Finance & Job Sims", "free", "Advanced", "5–6 hours", "Real software engineering tasks from CommBank's tech team.", "https://www.theforage.com/simulations/commonwealth-bank/software-engineering-c4hw"),

  // ── Simplilearn ──
  c("Simplilearn SkillUp — free courses", "Simplilearn", "simplilearn.com", "Programming & DSA", "free", "Beginner", "Self-paced", "Free courses with completion certificates in AI, cloud, data, coding and more.", "https://www.simplilearn.com/skillup-free-online-courses"),
  c("Simplilearn Professional Programs", "Simplilearn", "simplilearn.com", "Data Science & AI", "paid", "Intermediate", "6–12 months", "Bootcamps and PG programs with university partners.", "https://www.simplilearn.com/"),

  // ── ICT Academy ──
  c("ICT Academy Learnathon & Certifications", "ICT Academy", "ictacademy.in", "Programming & DSA", "free", "Beginner", "Varies", "Government-backed skilling programs and industry certifications for students.", "https://ictacademy.in/"),

  // ── GeeksforGeeks ──
  c("DSA & Complete Interview Preparation", "GeeksforGeeks", "geeksforgeeks.org", "Programming & DSA", "paid", "Intermediate", "Self-paced", "GfG's flagship DSA and placement preparation course, with a certificate.", "https://www.geeksforgeeks.org/courses/placement-360-cip-complete-tech-interview"),
  c("GeeksforGeeks Courses", "GeeksforGeeks", "geeksforgeeks.org", "Programming & DSA", "paid", "Beginner", "Varies", "Courses on DSA, web development, data science and placement prep (some free).", "https://www.geeksforgeeks.org/courses"),

  // ── HackerRank skills certifications (free) ──
  c("Problem Solving (Basic)", "HackerRank", "hackerrank.com", "Programming & DSA", "free", "Beginner", "90 min test", "Free skill certification test on basic data structures and algorithms.", "https://www.hackerrank.com/skills-verification/problem_solving_basic"),
  c("Problem Solving (Intermediate)", "HackerRank", "hackerrank.com", "Programming & DSA", "free", "Intermediate", "90 min test", "Prove intermediate algorithmic problem-solving skill.", "https://www.hackerrank.com/skills-verification/problem_solving_intermediate"),
  c("Python (Basic)", "HackerRank", "hackerrank.com", "Programming & DSA", "free", "Beginner", "90 min test", "Free certification test on Python fundamentals.", "https://www.hackerrank.com/skills-verification/python_basic"),
  c("Java (Basic)", "HackerRank", "hackerrank.com", "Programming & DSA", "free", "Beginner", "90 min test", "Free certification test on Java fundamentals.", "https://www.hackerrank.com/skills-verification/java_basic"),
  c("SQL (Basic)", "HackerRank", "hackerrank.com", "Databases", "free", "Beginner", "90 min test", "Free certification test on SQL queries.", "https://www.hackerrank.com/skills-verification/sql_basic"),
  c("JavaScript (Basic)", "HackerRank", "hackerrank.com", "Web Development", "free", "Beginner", "90 min test", "Free certification test on JavaScript fundamentals.", "https://www.hackerrank.com/skills-verification/javascript_basic"),
  c("React (Basic)", "HackerRank", "hackerrank.com", "Web Development", "free", "Beginner", "90 min test", "Free certification test on React.", "https://www.hackerrank.com/skills-verification/react_basic"),
  c("Software Engineer Role Certification", "HackerRank", "hackerrank.com", "Programming & DSA", "free", "Intermediate", "Test", "Role-based certification covering problem solving, SQL and REST APIs.", "https://www.hackerrank.com/skills-verification/software_engineer"),

  // ── Coursera ──
  c("Machine Learning Specialization (Andrew Ng)", "Stanford · DeepLearning.AI · Coursera", "coursera.org", "Data Science & AI", "audit", "Beginner", "2–3 months", "The world's most popular ML course, rebuilt with Python.", "https://www.coursera.org/specializations/machine-learning-introduction"),
  c("Deep Learning Specialization", "DeepLearning.AI · Coursera", "coursera.org", "Data Science & AI", "audit", "Intermediate", "3–4 months", "Neural networks, CNNs, sequence models and best practices.", "https://www.coursera.org/specializations/deep-learning"),
  c("Python for Everybody", "University of Michigan · Coursera", "coursera.org", "Programming & DSA", "audit", "Beginner", "2–3 months", "A friendly introduction to programming and data with Python.", "https://www.coursera.org/specializations/python"),
  c("IBM Data Science Professional Certificate", "IBM · Coursera", "coursera.org", "Data Science & AI", "paid", "Beginner", "4–5 months", "Python, SQL, data analysis, visualisation and ML.", "https://www.coursera.org/professional-certificates/ibm-data-science"),
  c("Meta Front-End Developer Professional Certificate", "Meta · Coursera", "coursera.org", "Web Development", "paid", "Beginner", "7 months", "HTML, CSS, JavaScript, React and UX from Meta engineers.", "https://www.coursera.org/professional-certificates/meta-front-end-developer"),
  c("Meta Back-End Developer Professional Certificate", "Meta · Coursera", "coursera.org", "Web Development", "paid", "Beginner", "8 months", "Python, Django, APIs, databases and deployment.", "https://www.coursera.org/professional-certificates/meta-back-end-developer"),
  c("Algorithms Specialization (Stanford)", "Stanford · Coursera", "coursera.org", "Programming & DSA", "audit", "Advanced", "4 months", "Divide and conquer, graphs, greedy algorithms and dynamic programming.", "https://www.coursera.org/specializations/algorithms"),
  c("Generative AI for Everyone", "DeepLearning.AI · Coursera", "coursera.org", "Data Science & AI", "audit", "Beginner", "6 hours", "How generative AI works and how to use it well.", "https://www.coursera.org/learn/generative-ai-for-everyone"),
  c("Coursera — search all certificates", "Coursera", "coursera.org", "Soft Skills & Career", "audit", "Beginner", "Varies", "Browse thousands of university and industry courses.", coursera("certificate")),

  // ── Udemy (paid) ──
  c("Complete Python Developer Courses", "Udemy", "udemy.com", "Programming & DSA", "paid", "Beginner", "20–40 hours", "Top-rated Python bootcamps with lifetime access and a certificate.", udemy("complete python bootcamp")),
  c("The Complete Web Development Bootcamp", "Udemy", "udemy.com", "Web Development", "paid", "Beginner", "60 hours", "Full-stack web development from HTML to React and Node.", udemy("complete web development bootcamp")),
  c("Java Programming Masterclass", "Udemy", "udemy.com", "Programming & DSA", "paid", "Beginner", "80 hours", "Comprehensive Java courses for beginners to advanced.", udemy("java programming masterclass")),
  c("Data Structures & Algorithms Courses", "Udemy", "udemy.com", "Programming & DSA", "paid", "Intermediate", "20–40 hours", "Top-rated DSA and coding-interview courses.", udemy("data structures and algorithms")),
  c("AWS Certification Prep", "Udemy", "udemy.com", "Cloud & DevOps", "paid", "Intermediate", "15–30 hours", "Highly rated prep courses for AWS exams.", udemy("aws certified")),
  c("Docker & Kubernetes Courses", "Udemy", "udemy.com", "Cloud & DevOps", "paid", "Intermediate", "20 hours", "Containers, orchestration and DevOps pipelines.", udemy("docker kubernetes")),
  c("Ethical Hacking Courses", "Udemy", "udemy.com", "Cybersecurity", "paid", "Beginner", "15 hours", "Practical penetration testing and security courses.", udemy("ethical hacking")),
  c("UI/UX & Figma Courses", "Udemy", "udemy.com", "Design & Marketing", "paid", "Beginner", "10–20 hours", "Design apps and websites in Figma.", udemy("figma ui ux")),
  c("Udemy free courses", "Udemy", "udemy.com", "Soft Skills & Career", "free", "Beginner", "Varies", "Free Udemy courses (free courses don't include a certificate).", "https://www.udemy.com/courses/free/"),

  // ── freeCodeCamp (free certifications) ──
  c("Responsive Web Design", "freeCodeCamp", "freecodecamp.org", "Web Development", "free", "Beginner", "300 hours", "HTML and CSS by building projects — free verified certification.", "https://www.freecodecamp.org/learn/2022/responsive-web-design/"),
  c("JavaScript Algorithms and Data Structures", "freeCodeCamp", "freecodecamp.org", "Web Development", "free", "Beginner", "300 hours", "JavaScript fundamentals, algorithms and projects.", "https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/"),
  c("Front End Development Libraries", "freeCodeCamp", "freecodecamp.org", "Web Development", "free", "Intermediate", "300 hours", "React, Redux, Bootstrap, jQuery and Sass.", "https://www.freecodecamp.org/learn/front-end-development-libraries/"),
  c("Back End Development and APIs", "freeCodeCamp", "freecodecamp.org", "Web Development", "free", "Intermediate", "300 hours", "Node.js, Express, MongoDB and APIs.", "https://www.freecodecamp.org/learn/back-end-development-and-apis/"),
  c("Relational Database", "freeCodeCamp", "freecodecamp.org", "Databases", "free", "Beginner", "300 hours", "Bash, SQL, PostgreSQL and Git through projects.", "https://www.freecodecamp.org/learn/relational-database/"),
  c("Scientific Computing with Python", "freeCodeCamp", "freecodecamp.org", "Programming & DSA", "free", "Beginner", "300 hours", "Python fundamentals through projects.", "https://www.freecodecamp.org/learn/scientific-computing-with-python/"),
  c("Data Analysis with Python", "freeCodeCamp", "freecodecamp.org", "Data Science & AI", "free", "Intermediate", "300 hours", "NumPy, Pandas, Matplotlib and Seaborn.", "https://www.freecodecamp.org/learn/data-analysis-with-python/"),
  c("Machine Learning with Python", "freeCodeCamp", "freecodecamp.org", "Data Science & AI", "free", "Intermediate", "300 hours", "TensorFlow and neural networks through projects.", "https://www.freecodecamp.org/learn/machine-learning-with-python/"),
  c("Information Security", "freeCodeCamp", "freecodecamp.org", "Cybersecurity", "free", "Intermediate", "300 hours", "HelmetJS, penetration testing with Python.", "https://www.freecodecamp.org/learn/information-security/"),

  // ── Other free platforms ──
  c("CS50: Introduction to Computer Science", "Harvard University", "cs50.harvard.edu", "Programming & DSA", "free", "Beginner", "10–20 weeks", "Harvard's legendary intro to CS — free certificate from CS50.", "https://cs50.harvard.edu/x/"),
  c("CS50's Web Programming with Python and JavaScript", "Harvard University", "cs50.harvard.edu", "Web Development", "free", "Intermediate", "12 weeks", "Django, React, SQL and scalable web apps.", "https://cs50.harvard.edu/web/"),
  c("CS50's Introduction to AI with Python", "Harvard University", "cs50.harvard.edu", "Data Science & AI", "free", "Intermediate", "7 weeks", "Search, knowledge, uncertainty, ML and neural networks.", "https://cs50.harvard.edu/ai/"),
  c("Kaggle Learn: Python", "Kaggle", "kaggle.com", "Data Science & AI", "free", "Beginner", "5 hours", "Free micro-course with a certificate of completion.", "https://www.kaggle.com/learn/python"),
  c("Kaggle Learn: Intro to Machine Learning", "Kaggle", "kaggle.com", "Data Science & AI", "free", "Beginner", "3 hours", "Build your first ML models with free certificates.", "https://www.kaggle.com/learn/intro-to-machine-learning"),
  c("Kaggle Learn: Pandas", "Kaggle", "kaggle.com", "Data Science & AI", "free", "Beginner", "4 hours", "Data manipulation with Pandas.", "https://www.kaggle.com/learn/pandas"),
  c("Kaggle Learn: Intro to SQL", "Kaggle", "kaggle.com", "Databases", "free", "Beginner", "3 hours", "SQL with BigQuery — free certificate.", "https://www.kaggle.com/learn/intro-to-sql"),
  c("IBM SkillsBuild", "IBM", "skillsbuild.org", "Data Science & AI", "free", "Beginner", "Self-paced", "Free courses and digital badges in AI, cloud, cybersecurity and data.", "https://skillsbuild.org/"),
  c("Infosys Springboard", "Infosys", "infyspringboard.onwingspan.com", "Programming & DSA", "free", "Beginner", "Self-paced", "Free courses and certificates in programming, AI and soft skills.", "https://infyspringboard.onwingspan.com/"),
  c("Great Learning Academy", "Great Learning", "mygreatlearning.com", "Data Science & AI", "free", "Beginner", "Self-paced", "1,000+ free courses with completion certificates.", "https://www.mygreatlearning.com/academy"),
  c("Oracle Cloud Infrastructure Foundations", "Oracle", "oracle.com", "Cloud & DevOps", "free", "Beginner", "Exam", "Free training and free exam for OCI Foundations Associate.", "https://mylearn.oracle.com/"),
  c("Oracle Java SE Certification", "Oracle", "oracle.com", "Programming & DSA", "paid", "Intermediate", "Exam", "Oracle Certified Professional: Java SE Developer.", "https://education.oracle.com/"),
  c("MongoDB University", "MongoDB", "learn.mongodb.com", "Databases", "free", "Beginner", "Self-paced", "Free MongoDB courses and skill badges (developer certification is paid).", "https://learn.mongodb.com/"),
  c("Postman API Fundamentals Student Expert", "Postman", "postman.com", "Web Development", "free", "Beginner", "5 hours", "Learn API testing and earn the Student Expert badge.", "https://academy.postman.com/"),
  c("Salesforce Trailhead", "Salesforce", "trailhead.salesforce.com", "Business, Finance & Job Sims", "free", "Beginner", "Self-paced", "Free badges in Salesforce, CRM, AI and admin skills.", "https://trailhead.salesforce.com/"),
  c("Introduction to Linux (LFS101)", "The Linux Foundation", "linuxfoundation.org", "Cloud & DevOps", "free", "Beginner", "60 hours", "Free Linux course from the Linux Foundation.", "https://training.linuxfoundation.org/training/introduction-to-linux/"),
  c("Linux Foundation Certifications (CKA, LFCS…)", "The Linux Foundation", "linuxfoundation.org", "Cloud & DevOps", "paid", "Advanced", "Exam", "Kubernetes, Linux sysadmin and cloud-native certifications.", "https://training.linuxfoundation.org/certification-catalog/"),
  c("Red Hat Certified System Administrator (RHCSA)", "Red Hat", "redhat.com", "Cloud & DevOps", "paid", "Intermediate", "Exam", "Hands-on Linux administration certification.", "https://www.redhat.com/en/services/certification/rhcsa"),
  c("NVIDIA Deep Learning Institute", "NVIDIA", "nvidia.com", "Data Science & AI", "audit", "Intermediate", "Self-paced", "Courses on deep learning, CUDA and generative AI (some free).", "https://www.nvidia.com/en-us/training/"),
  c("Hugging Face Courses", "Hugging Face", "huggingface.co", "Data Science & AI", "free", "Intermediate", "Self-paced", "Free courses on LLMs, agents, diffusion models and more.", "https://huggingface.co/learn"),
  c("ISC2 Certified in Cybersecurity (CC)", "ISC2", "isc2.org", "Cybersecurity", "free", "Beginner", "Exam", "Entry-level security certification — free training and exam via ISC2's program.", "https://www.isc2.org/certifications/cc"),
  c("CompTIA Security+", "CompTIA", "comptia.org", "Cybersecurity", "paid", "Intermediate", "Exam", "Globally recognised baseline cybersecurity certification.", "https://www.comptia.org/en-us/certifications/security/"),
  c("Certified Ethical Hacker (CEH)", "EC-Council", "eccouncil.org", "Cybersecurity", "paid", "Advanced", "Exam", "Industry-recognised ethical hacking certification.", "https://www.eccouncil.org/train-certify/certified-ethical-hacker-ceh/"),
  c("Spoken Tutorial (IIT Bombay)", "IIT Bombay", "spoken-tutorial.org", "Programming & DSA", "free", "Beginner", "Self-paced", "Free tutorials on Python, C, Java, LaTeX, Scilab and more with test certificates.", "https://spoken-tutorial.org/"),
  c("MATLAB Onramp & Self-Paced Courses", "MathWorks", "mathworks.com", "Core Engineering", "free", "Beginner", "2 hours", "Free MATLAB and Simulink onramps with certificates.", "https://matlabacademy.mathworks.com/"),
  c("SOLIDWORKS CSWA", "Dassault Systèmes", "solidworks.com", "Core Engineering", "paid", "Beginner", "Exam", "Certified SOLIDWORKS Associate for mechanical design.", "https://www.solidworks.com/solidworks-certification-program"),
  c("Autodesk Certified Professional (AutoCAD, Revit, Fusion)", "Autodesk", "autodesk.com", "Core Engineering", "paid", "Intermediate", "Exam", "Industry certifications for AutoCAD, Revit and Fusion 360.", "https://www.autodesk.com/certification/overview"),
  c("HP LIFE — Business & IT skills", "HP Foundation", "life-global.org", "Business, Finance & Job Sims", "free", "Beginner", "Self-paced", "Free courses in business, IT and entrepreneurship with certificates.", "https://www.life-global.org/"),
  c("LinkedIn Learning", "LinkedIn", "linkedin.com", "Soft Skills & Career", "paid", "Beginner", "Self-paced", "Thousands of courses with shareable certificates on your LinkedIn profile.", "https://www.linkedin.com/learning/"),
  c("Internshala Trainings", "Internshala", "internshala.com", "Soft Skills & Career", "paid", "Beginner", "4–8 weeks", "Affordable online trainings with certificates for students.", "https://trainings.internshala.com/"),
  c("edX — university courses", "edX", "edx.org", "Soft Skills & Career", "audit", "Beginner", "Varies", "Courses from MIT, Harvard, IIT Bombay and more — audit free, certificate paid.", "https://www.edx.org/"),
  c("Meta Blueprint (Digital Marketing)", "Meta", "facebookblueprint.com", "Design & Marketing", "audit", "Beginner", "Self-paced", "Free training; paid exams for Meta marketing certifications.", "https://www.facebookblueprint.com/"),
  c("HubSpot Academy", "HubSpot", "academy.hubspot.com", "Design & Marketing", "free", "Beginner", "Self-paced", "Free certifications in inbound marketing, SEO, content and sales.", "https://academy.hubspot.com/"),
  c("Canva Design School", "Canva", "canva.com", "Design & Marketing", "free", "Beginner", "Self-paced", "Free graphic design courses and tutorials.", "https://www.canva.com/designschool/"),
  c("Figma Learn", "Figma", "figma.com", "Design & Marketing", "free", "Beginner", "Self-paced", "Official Figma tutorials for UI and UX design.", "https://help.figma.com/hc/en-us/categories/360002051613"),
  c("NISM Certifications (Securities Markets)", "NISM", "nism.ac.in", "Business, Finance & Job Sims", "paid", "Beginner", "Exam", "SEBI's certifications for careers in securities markets.", "https://www.nism.ac.in/"),
  c("Corporate Finance Institute — free courses", "CFI", "corporatefinanceinstitute.com", "Business, Finance & Job Sims", "free", "Beginner", "Self-paced", "Free Excel, accounting and finance fundamentals courses.", "https://corporatefinanceinstitute.com/collections/free-courses/"),
];
