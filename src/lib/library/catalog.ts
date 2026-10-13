/** B.Tech departments and the subjects (Open Library search terms) shown in the E-Library. */
export const DEPARTMENTS: { id: string; name: string; short: string; subjects: string[] }[] = [
  {
    id: "cse",
    name: "Computer Science & Engineering",
    short: "CSE",
    subjects: [
      "Data Structures",
      "Algorithms",
      "Database Management Systems",
      "Operating Systems",
      "Computer Networks",
      "Compiler Design",
      "Theory of Computation",
      "Computer Architecture",
      "Software Engineering",
      "Artificial Intelligence",
      "Machine Learning",
      "Deep Learning",
      "Cryptography",
      "Cloud Computing",
      "Computer Graphics",
      "Discrete Mathematics",
    ],
  },
  {
    id: "it",
    name: "Information Technology & Programming",
    short: "IT",
    subjects: ["Python Programming", "Java Programming", "C Programming", "C++ Programming", "JavaScript", "Web Development", "Data Science", "Big Data", "Internet of Things", "Cyber Security", "Blockchain", "Mobile App Development"],
  },
  {
    id: "ece",
    name: "Electronics & Communication",
    short: "ECE",
    subjects: ["Electronic Devices and Circuits", "Digital Electronics", "Analog Circuits", "Signals and Systems", "Digital Signal Processing", "Communication Systems", "Microprocessors", "Embedded Systems", "VLSI Design", "Antennas and Wave Propagation", "Control Systems", "Wireless Communication"],
  },
  {
    id: "eee",
    name: "Electrical & Electronics",
    short: "EEE",
    subjects: ["Electrical Circuits", "Electrical Machines", "Power Systems", "Power Electronics", "Electromagnetic Fields", "Electrical Measurements", "Renewable Energy", "High Voltage Engineering", "Electric Drives", "Switchgear and Protection"],
  },
  {
    id: "mech",
    name: "Mechanical Engineering",
    short: "MECH",
    subjects: ["Engineering Mechanics", "Thermodynamics", "Fluid Mechanics", "Strength of Materials", "Theory of Machines", "Heat Transfer", "Machine Design", "Manufacturing Processes", "Automobile Engineering", "Robotics", "CAD CAM", "Refrigeration and Air Conditioning"],
  },
  {
    id: "civil",
    name: "Civil Engineering",
    short: "CIVIL",
    subjects: ["Structural Analysis", "Surveying", "Concrete Technology", "Geotechnical Engineering", "Transportation Engineering", "Hydraulics", "Environmental Engineering", "Building Materials", "Design of Steel Structures", "Estimation and Costing"],
  },
  {
    id: "chem",
    name: "Chemical & Biotechnology",
    short: "CHEM/BT",
    subjects: ["Chemical Engineering", "Mass Transfer", "Chemical Reaction Engineering", "Process Control", "Biochemistry", "Biotechnology", "Microbiology", "Genetic Engineering"],
  },
  {
    id: "aero",
    name: "Aerospace & Instrumentation",
    short: "AERO",
    subjects: ["Aerodynamics", "Aircraft Structures", "Propulsion", "Flight Mechanics", "Instrumentation", "Sensors and Transducers"],
  },
  {
    id: "math",
    name: "Mathematics & Sciences",
    short: "M&S",
    subjects: ["Engineering Mathematics", "Linear Algebra", "Calculus", "Probability and Statistics", "Differential Equations", "Numerical Methods", "Engineering Physics", "Engineering Chemistry", "Quantum Mechanics"],
  },
  {
    id: "hum",
    name: "Management & Humanities",
    short: "MGMT",
    subjects: ["Engineering Economics", "Project Management", "Entrepreneurship", "Technical Communication", "Professional Ethics", "Operations Research"],
  },
];

/** Restricts free-text searches to engineering, science and technology books. */
export const BTECH_SCOPE =
  '(subject:engineering OR subject:"computer science" OR subject:technology OR subject:mathematics OR subject:physics OR subject:electronics OR subject:programming OR subject:chemistry OR subject:"electrical engineering" OR subject:"mechanical engineering" OR subject:"civil engineering" OR subject:computers)';

/** Free, complete textbooks hosted by their authors or open-education projects. */
export const OPEN_TEXTBOOKS = [
  { title: "Operating Systems: Three Easy Pieces", author: "Arpaci-Dusseau", url: "https://pages.cs.wisc.edu/~remzi/OSTEP/", tag: "OS" },
  { title: "Algorithms", author: "Jeff Erickson", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/", tag: "Algorithms" },
  { title: "Open Data Structures", author: "Pat Morin", url: "https://opendatastructures.org/", tag: "DSA" },
  { title: "Dive into Deep Learning", author: "Zhang, Lipton, Li, Smola", url: "https://d2l.ai/", tag: "Deep Learning" },
  { title: "Mathematics for Machine Learning", author: "Deisenroth, Faisal, Ong", url: "https://mml-book.github.io/", tag: "ML Maths" },
  { title: "Deep Learning", author: "Goodfellow, Bengio, Courville", url: "https://www.deeplearningbook.org/", tag: "Deep Learning" },
  { title: "Think Python (2nd ed.)", author: "Allen B. Downey", url: "https://greenteapress.com/wp/think-python-2e/", tag: "Python" },
  { title: "Eloquent JavaScript", author: "Marijn Haverbeke", url: "https://eloquentjavascript.net/", tag: "JavaScript" },
  { title: "Pro Git", author: "Chacon & Straub", url: "https://git-scm.com/book/en/v2", tag: "Git" },
  { title: "Crafting Interpreters", author: "Robert Nystrom", url: "https://craftinginterpreters.com/", tag: "Compilers" },
  { title: "Structure and Interpretation of Computer Programs", author: "Abelson & Sussman", url: "https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/6515/sicp.zip/index.html", tag: "Programming" },
  { title: "Linear Algebra Done Right (4th ed.)", author: "Sheldon Axler", url: "https://linear.axler.net/", tag: "Maths" },
  { title: "Introduction to Probability", author: "Blitzstein & Hwang", url: "https://projects.iq.harvard.edu/stat110/home", tag: "Probability" },
  { title: "Engineering LibreTexts (hundreds of books)", author: "LibreTexts", url: "https://eng.libretexts.org/Bookshelves", tag: "All branches" },
  { title: "OpenStax (Physics, Calculus, Chemistry…)", author: "Rice University", url: "https://openstax.org/subjects", tag: "Sciences" },
  { title: "Open Textbook Library — Engineering", author: "Univ. of Minnesota", url: "https://open.umn.edu/opentextbooks/subjects/engineering", tag: "All branches" },
  { title: "NPTEL (IIT/IISc courses & notes)", author: "IITs & IISc", url: "https://nptel.ac.in/courses", tag: "All branches" },
  { title: "MIT OpenCourseWare — Engineering", author: "MIT", url: "https://ocw.mit.edu/search/?d=Electrical%20Engineering%20and%20Computer%20Science", tag: "All branches" },
];
