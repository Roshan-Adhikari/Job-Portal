/* js/resume.js — Resume engine with PDF.js support */

const ResumeEngine = (() => {

  const SKILL_KEYWORDS = [
    "program management","project management","pmp","prince2","pmo","portfolio management",
    "agile","scrum","kanban","waterfall","sdlc","deliverables","roadmap","okr","kpi",
    "stakeholder management","cross-functional","risk management","change management",
    "ms project","jira","confluence","asana","smartsheet","lean","six sigma",
    "account management","key account","crm","salesforce","hubspot","upsell","cross-sell",
    "renewal","churn","nps","customer success","b2b","b2c","enterprise sales","saas sales",
    "revenue growth","quota","pipeline","meddic","solution selling",
    "brand management","brand strategy","brand equity","p&l","atl","btl","brand positioning",
    "consumer insights","campaign management","agency management","brand guidelines",
    "market share","brand health","advertising","creative direction","fmcg","d2c",
    "marketing strategy","go-to-market","gtm","market research","competitive analysis",
    "marketing planning","integrated marketing","demand generation","lead generation",
    "content marketing","email marketing","seo","sem","google ads","meta ads",
    "performance marketing","growth marketing","digital marketing","social media",
    "influencer marketing","analytics","excel","sql","python","tableau","power bi",
    "looker","ga4","google analytics","adobe","canva","figma","marketo",
    "aws","azure","gcp","docker","kubernetes","git","api","leadership","communication",
    "presentation","negotiation","problem solving","analytical","data-driven",
    "strategic thinking","collaboration","mentoring","mba","iim","iit","pgdm",
    "b.tech","engineering","bachelor","master","phd","ca","cfa"
  ];

  let resumeData = null;
  let pdfJsReady = false;

  // Load PDF.js from CDN if not already loaded
  function loadPdfJs() {
    return new Promise((resolve) => {
      if (window.pdfjsLib) { resolve(); return; }
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      script.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        pdfJsReady = true;
        resolve();
      };
      script.onerror = () => resolve(); // graceful fallback
      document.head.appendChild(script);
    });
  }

  // Extract text from PDF using PDF.js
  async function extractPdfText(file) {
    await loadPdfJs();
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map(item => item.str).join(" ");
      fullText += pageText + " ";
    }
    return fullText.toLowerCase().replace(/\s+/g, " ").trim();
  }

  // Extract text from plain text / docx (read as text)
  function extractPlainText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        let text = e.target.result || "";
        // Strip non-printable chars that come from binary .doc files
        text = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, " ");
        resolve(text.toLowerCase().replace(/\s+/g, " ").trim());
      };
      reader.onerror = () => reject(new Error("Could not read file"));
      reader.readAsText(file);
    });
  }

  // Master extraction — picks strategy by file type
  async function extractText(file) {
    const type = file.type || "";
    const name = (file.name || "").toLowerCase();

    if (type === "application/pdf" || name.endsWith(".pdf")) {
      try {
        return await extractPdfText(file);
      } catch (e) {
        console.warn("PDF.js failed, falling back to text read:", e);
        return await extractPlainText(file);
      }
    }
    // .txt, .doc, .docx — read as text (works well for .txt, partially for .docx)
    return await extractPlainText(file);
  }

  function parseSkills(text) {
    const found = new Set();
    const t = text.toLowerCase();
    SKILL_KEYWORDS.forEach(skill => {
      if (t.includes(skill)) found.add(skill);
    });
    const expMatch = t.match(/(\d+)\+?\s*years?\s*(?:of\s*)?(?:experience|exp)/i);
    if (expMatch) found.add(`${expMatch[1]}+ years exp`);
    return Array.from(found);
  }

  function scoreJob(job, skills) {
    if (!skills || !skills.length) return 0;
    const skillsLower = skills.map(s => s.toLowerCase());
    const jobText = (job.title + " " + job.desc + " " + (job.skills||[]).join(" ")).toLowerCase();
    let matched = 0, total = 0;
    skillsLower.forEach(skill => {
      const w = skill.length > 5 ? 2 : 1;
      total += w;
      if (jobText.includes(skill)) matched += w;
    });
    (job.skills||[]).forEach(js => {
      const jsl = js.toLowerCase();
      if (skillsLower.some(s => jsl.includes(s) || s.includes(jsl))) { matched += 2; total += 2; }
    });
    return Math.min(100, Math.round(total > 0 ? (matched/total)*120 : 0));
  }

  function matchJobs(jobs, skills) {
    return jobs.map(j => ({ ...j, matchScore: scoreJob(j, skills) })).sort((a,b) => b.matchScore - a.matchScore);
  }

  async function processResume(file) {
    const text = await extractText(file);
    if (!text || text.trim().length < 20) throw new Error("Could not extract readable text from file");
    const skills = parseSkills(text);
    resumeData = { file, text, skills };
    return { skills, wordCount: text.split(" ").length };
  }

  function getResumeData() { return resumeData; }
  function clearResume()   { resumeData = null; }
  function getSkills()     { return resumeData ? resumeData.skills : []; }

  return { processResume, matchJobs, getResumeData, clearResume, getSkills, scoreJob };
})();
