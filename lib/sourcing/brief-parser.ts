export interface ParsedBrief {
  rawBrief: string;
  semanticQuery: string;
  skills: string[];
  locations: string[];
  maxHourlyRateCents: number | null;
  minExperienceYears: number | null;
  remoteOnly: boolean;
  domain: string | null;
}

const COMMON_SKILLS = [
  "typescript",
  "javascript",
  "react",
  "next.js",
  "node.js",
  "python",
  "rust",
  "go",
  "golang",
  "pytorch",
  "sql",
  "postgresql",
  "kubernetes",
  "aws",
  "docker",
  "graphql",
  "tailwind",
  "vue",
  "angular",
  "java",
  "c\\+\\+",
  "c#",
  "ruby",
  "php",
  "swift",
  "kotlin",
];

const COMMON_LOCATIONS = [
  "us",
  "united states",
  "eu",
  "europe",
  "uk",
  "united kingdom",
  "canada",
  "india",
  "brazil",
  "remote",
  "san francisco",
  "new york",
  "london",
  "berlin",
];

export function parseNaturalLanguageBrief(brief: string): ParsedBrief {
  if (!brief || typeof brief !== "string") {
    return {
      rawBrief: "",
      semanticQuery: "",
      skills: [],
      locations: [],
      maxHourlyRateCents: null,
      minExperienceYears: null,
      remoteOnly: false,
      domain: null,
    };
  }

  // Extract skills
  const skills: string[] = [];
  for (const skill of COMMON_SKILLS) {
    try {
      const regex = new RegExp(`\\b${skill}\\b`, "i");
      if (regex.test(brief)) {
        const rawClean = skill.replace(/\\\\/g, "");
        const canonical =
          rawClean === "javascript"
            ? "JavaScript"
            : rawClean === "typescript"
            ? "TypeScript"
            : rawClean === "react"
            ? "React"
            : rawClean === "next.js"
            ? "Next.js"
            : rawClean === "node.js"
            ? "Node.js"
            : rawClean === "python"
            ? "Python"
            : rawClean === "rust"
            ? "Rust"
            : rawClean === "go" || rawClean === "golang"
            ? "Go"
            : rawClean === "pytorch"
            ? "PyTorch"
            : rawClean === "sql" || rawClean === "postgresql"
            ? "SQL"
            : rawClean === "kubernetes"
            ? "Kubernetes"
            : rawClean === "aws"
            ? "AWS"
            : rawClean === "c\\+\\+" || rawClean === "c++"
            ? "C++"
            : rawClean === "c#"
            ? "C#"
            : rawClean.charAt(0).toUpperCase() + rawClean.slice(1);
        if (!skills.includes(canonical)) {
          skills.push(canonical);
        }
      }
    } catch {
      // ignore invalid regex
    }
  }

  // Extract locations
  const locations: string[] = [];
  for (const loc of COMMON_LOCATIONS) {
    if (new RegExp(`\\b${loc}\\b`, "i").test(brief)) {
      const canonical =
        loc === "us" || loc === "united states"
          ? "US"
          : loc === "eu" || loc === "europe"
          ? "EU"
          : loc === "uk" || loc === "united kingdom"
          ? "UK"
          : loc.charAt(0).toUpperCase() + loc.slice(1);
      if (!locations.includes(canonical)) {
        locations.push(canonical);
      }
    }
  }

  // Remote only check
  const remoteOnly =
    /\bremote\b/i.test(brief) || /\banywhere\b/i.test(brief) || locations.includes("Remote");
  if (remoteOnly && !locations.includes("Remote")) {
    locations.push("Remote");
  }

  // Max hourly rate e.g. "max $120/hr", "$150/hour", "$100/hr", "under $140/hr"
  let maxHourlyRateCents: number | null = null;
  const rateMatch = brief.match(/\$?(\d+)\s*(?:\/|per)\s*(?:hr|hour)/i) || brief.match(/(?:max|under|below)\s*\$?(\d+)/i);
  if (rateMatch && rateMatch[1]) {
    const dollars = parseInt(rateMatch[1], 10);
    if (!isNaN(dollars)) {
      maxHourlyRateCents = dollars * 100;
    }
  }

  // Experience years e.g. "5+ years", "senior", "3 years experience"
  let minExperienceYears: number | null = null;
  const expMatch = brief.match(/(\d+)\+?\s*(?:years?|yrs)/i);
  if (expMatch && expMatch[1]) {
    minExperienceYears = parseInt(expMatch[1], 10);
  } else if (/\bsenior\b/i.test(brief)) {
    minExperienceYears = 5;
  } else if (/\bstaff\b/i.test(brief) || /\bprincipal\b/i.test(brief)) {
    minExperienceYears = 8;
  } else if (/\bjr\.?\b/i.test(brief) || /\bjuniowr\b/i.test(brief)) {
    minExperienceYears = 1;
  }

  // Domain detection
  let domain: string | null = null;
  if (/fintech|finance|banking|payments/i.test(brief)) domain = "Fintech";
  else if (/health|healthcare|biotech|medical/i.test(brief)) domain = "Healthcare";
  else if (/ai|ml|machine learning|llm|generative/i.test(brief)) domain = "AI/ML";
  else if (/saas|b2b|enterprise/i.test(brief)) domain = "SaaS";
  else if (/crypto|web3|blockchain/i.test(brief)) domain = "Web3";

  const semanticQuery = brief.trim();

  return {
    rawBrief: brief,
    semanticQuery,
    skills,
    locations,
    maxHourlyRateCents,
    minExperienceYears,
    remoteOnly,
    domain,
  };
}
