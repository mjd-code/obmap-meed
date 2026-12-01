import { parseFrontmatter, writeFrontmatter } from "@/domains/editor/shared/utils/frontmatterField";
import { detectListLayout } from "@/domains/editor/shared/utils/frontmatterUtils";
import type { FrontmatterProperty } from "@/domains/editor/shared/utils/editor.types";
import {
  normalizeConditioningMode,
  type AcademyConditioningMode,
  type AcademyNodeLevel,
  type EffectiveRuntimeConfig,
  type LmsNodeStatus,
  type VaultManifestV4,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type { Node } from "@/domains/graph/shared/utils/graph.types";

export const CONDITIONING_MODE_LABELS: Record<AcademyConditioningMode, { short: string; desc: string }> = {
  full_guided_gate: { short: "1 · Full Guided Gate", desc: "Segel materi RPS terkunci & arahkan ke RPS prasyarat aktif" },
  soft_preview: { short: "2 · Soft Read-Only Preview", desc: "Izinkan baca pratinjau read-only, kunci kuis & kenaikan RPS" },
  strict_click_block: { short: "3 · Strict Click Block", desc: "Tolak klik file/folder terkunci di File Explorer & Graph" },
};

export interface AcademyStudentSubNode {
  id: string;
  studentName: string;
  studentHandle: string;
  title: string;
  status: "draft" | "submitted" | "mastered";
  kmrId?: string;
  updatedAt: string;
}

export interface AcademyNodeRule {
  template: string;
  requiredYaml: string[];
  maxFiles: number;
  crud: string;
  timeWindow: string;
  zenMode: boolean;
}

export interface AcademyTreeNode {
  id: string;
  level: AcademyNodeLevel;
  code: string;
  title: string;
  parentId: string | null;
  semester: number;
  courseCode: string;
  courseFolderId: string | null;
  semesterFolderId: string | null;
  weekNumber: number | null;
  prevNodeId: string | null;
  nextNodeId: string | null;
  blockingPrerequisiteIds: string[];
  firstUnmasteredPrereqId: string | null;
  duration: string;
  prerequisites: string[];
  initialStatus: LmsNodeStatus;
  summary: string;
  rules: AcademyNodeRule;
  studentSubNodes: AcademyStudentSubNode[];
  quizQuestion: string;
  quizOptions: string[];
  correctOptionIndex: number;
}

export interface AcademyFolderRollup {
  folderId: string;
  status: LmsNodeStatus;
  masteredCount: number;
  totalCount: number;
  firstActiveNodeId: string | null;
  isCourseFolder: boolean;
  isSemesterFolder: boolean;
}

const LEVEL_RANK: Record<AcademyNodeLevel, number> = {
  falsafah: 1,
  kurikulum: 2,
  silabus: 3,
  rps: 4,
  instruksi: 5,
};

const DEFAULT_LEVEL_LABEL: Record<AcademyNodeLevel, string> = {
  falsafah: "L1 - Falsafah",
  kurikulum: "L2 - Kurikulum",
  silabus: "L3 - Silabus",
  rps: "L4 - RPS",
  instruksi: "L5 - Instruksi/Tugas",
};

function isAcademyLevel(value: unknown): value is AcademyNodeLevel {
  return (
    typeof value === "string" &&
    (value.toLowerCase() as AcademyNodeLevel) in LEVEL_RANK
  );
}

function slugifyToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\.md$/i, "")
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-");
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  if (typeof value === "string") {
    return value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function readPropMap(node: Node): Record<string, unknown> {
  const info = parseFrontmatter(node.content ?? "");
  const out: Record<string, unknown> = {};
  for (const p of info.properties) {
    out[p.key.toLowerCase()] = p.value;
  }
  return out;
}

function extractBodySummary(content: string): string {
  const stripped = content
    .replace(/^---[\s\S]*?\n---/, "")
    .replace(/^#+\s.*$/gm, "")
    .trim();
  const firstLine = stripped.split(/\r?\n/).find((l) => l.trim().length > 0);
  return (firstLine ?? "Simpul kompetensi berbasis Markdown & YAML.").slice(0, 180);
}

export function upsertYamlFieldsInMarkdown(
  doc: string,
  updates: Record<string, unknown>,
): string {
  const info = parseFrontmatter(doc);
  const layout = info.raw ? detectListLayout(info.raw) : "block";
  const nextProps: FrontmatterProperty[] = [...info.properties];

  for (const [key, value] of Object.entries(updates)) {
    const idx = nextProps.findIndex((p) => p.key.toLowerCase() === key.toLowerCase());
    const inferredType: FrontmatterProperty["type"] = Array.isArray(value)
      ? "list"
      : typeof value === "boolean"
        ? "checkbox"
        : typeof value === "number"
          ? "number"
          : "text";
    if (idx >= 0) {
      nextProps[idx] = { ...nextProps[idx], value };
    } else {
      nextProps.push({ key, type: inferredType, value });
    }
  }

  return writeFrontmatter(doc, nextProps, layout);
}

function inferFolderMetadata(
  node: Node,
  props: Record<string, unknown>,
  nodeById: Map<string, Node>,
): {
  semester: number;
  courseCode: string;
  courseFolderId: string | null;
  semesterFolderId: string | null;
  weekNumber: number | null;
} {
  let courseFolderId: string | null = null;
  let semesterFolderId: string | null = null;
  let inferredSemester: number | null =
    typeof props.semester === "number"
      ? props.semester
      : typeof props.semester === "string" && /^\d+$/.test(props.semester)
        ? Number(props.semester)
        : null;
  let inferredCourse =
    typeof props.course_code === "string" && props.course_code.trim()
      ? props.course_code.trim().toUpperCase()
      : null;

  let curId = node.parentId;
  const visited = new Set<string>();
  while (curId && !visited.has(curId)) {
    visited.add(curId);
    const folder = nodeById.get(curId);
    if (!folder) break;
    const fname = folder.name;
    const semMatch = fname.match(/semester[-\s_]*(\d+)/i);
    if (semMatch) {
      semesterFolderId = folder.id;
      if (!inferredSemester) inferredSemester = Number(semMatch[1]);
    }
    const mkMatch = fname.match(/\b(MK\d{3}|CS\d{3}|IF\d{3})\b/i);
    if (mkMatch) {
      courseFolderId = folder.id;
      if (!inferredCourse) inferredCourse = mkMatch[1].toUpperCase();
    } else if (!courseFolderId && folder.parentId) {
      courseFolderId = folder.id;
    }
    curId = folder.parentId;
  }

  if (!inferredCourse) {
    const nameMk = node.name.match(/\b(MK\d{3}|CS\d{3}|IF\d{3})\b/i);
    inferredCourse = nameMk ? nameMk[1].toUpperCase() : "INTI";
  }
  if (!inferredSemester) {
    inferredSemester = inferredCourse.startsWith("MK2") ? 2 : 1;
  }

  let weekNumber: number | null =
    typeof props.week === "number"
      ? props.week
      : typeof props.week === "string" && /^\d+$/.test(props.week)
        ? Number(props.week)
        : null;
  if (weekNumber === null) {
    const rpsMatch = node.name.match(/rps[-\s_]*0*(\d+)/i);
    if (rpsMatch) weekNumber = Number(rpsMatch[1]);
  }

  return {
    semester: inferredSemester,
    courseCode: inferredCourse,
    courseFolderId,
    semesterFolderId,
    weekNumber,
  };
}

/**
 * Menurunkan 5-level Academy Competence Tree secara deterministik langsung dari
 * berkas Markdown + YAML frontmatter serta struktur folder pada vault aktif.
 */
export function deriveAcademyTreeFromNodes(
  vaultNodes: readonly Node[],
  academyConfig: VaultManifestV4["study_rules"] | EffectiveRuntimeConfig["academy"],
  learnerProgress?: Record<string, { status?: LmsNodeStatus }>,
): {
  nodes: AcademyTreeNode[];
  statuses: Record<string, LmsNodeStatus>;
  folderRollups: Record<string, AcademyFolderRollup>;
} {
  const nodeById = new Map(vaultNodes.map((n) => [n.id, n]));
  const fileNodes = vaultNodes.filter((n) => n.type === "file");
  const rawCompetences: Array<{
    node: Node;
    props: Record<string, unknown>;
    level: AcademyNodeLevel;
    rawPrereqs: string[];
    meta: ReturnType<typeof inferFolderMetadata>;
  }> = [];

  for (const node of fileNodes) {
    const props = readPropMap(node);
    const levelRaw = props.study_level ?? props.academy_level ?? props.lms_role;
    if (isAcademyLevel(levelRaw)) {
      const level = levelRaw.toLowerCase() as AcademyNodeLevel;
      rawCompetences.push({
        node,
        props,
        level,
        rawPrereqs: asStringList(props.prerequisites),
        meta: inferFolderMetadata(node, props, nodeById),
      });
    }
  }

  if (rawCompetences.length === 0) {
    return { nodes: [], statuses: {}, folderRollups: {} };
  }

  // Indeks alias agar prerequisites boleh merujuk id, academy_code, atau slug nama berkas
  const aliasToId = new Map<string, string>();
  for (const entry of rawCompetences) {
    aliasToId.set(entry.node.id.toLowerCase(), entry.node.id);
    aliasToId.set(slugifyToken(entry.node.name), entry.node.id);
    const code = typeof entry.props.academy_code === "string" ? entry.props.academy_code : "";
    if (code) aliasToId.set(slugifyToken(code), entry.node.id);
  }

  // Urutkan mengikuti alur kurikulum akademik:
  // 1) Falsafah & Kurikulum Induk di awal
  // 2) Semester 1 -> Semester 2 -> Kode Mata Kuliah (MK101 -> MK102 -> MK201 -> MK202)
  // 3) Silabus -> RPS (Minggu 1..N) -> Instruksi/Tugas
  rawCompetences.sort((a, b) => {
    const aIsFoundation = a.level === "falsafah" || a.level === "kurikulum" ? 0 : 1;
    const bIsFoundation = b.level === "falsafah" || b.level === "kurikulum" ? 0 : 1;
    if (aIsFoundation !== bIsFoundation) return aIsFoundation - bIsFoundation;
    if (aIsFoundation === 0) {
      const rDiff = LEVEL_RANK[a.level] - LEVEL_RANK[b.level];
      return rDiff !== 0 ? rDiff : a.node.name.localeCompare(b.node.name);
    }
    if (a.meta.semester !== b.meta.semester) return a.meta.semester - b.meta.semester;
    if (a.meta.courseCode !== b.meta.courseCode) {
      return a.meta.courseCode.localeCompare(b.meta.courseCode);
    }
    const rankDiff = LEVEL_RANK[a.level] - LEVEL_RANK[b.level];
    if (rankDiff !== 0) return rankDiff;
    const aWeek = a.meta.weekNumber ?? 0;
    const bWeek = b.meta.weekNumber ?? 0;
    if (aWeek !== bWeek) return aWeek - bWeek;
    return a.node.name.localeCompare(b.node.name);
  });

  // Hubungkan student submissions dari file nyata bertanda academy_role: student_submission
  const submissionsByParentId = new Map<string, AcademyStudentSubNode[]>();
  for (const node of fileNodes) {
    const props = readPropMap(node);
    const role = String(props.academy_role ?? "").toLowerCase();
    if (role !== "student_submission") continue;
    const parentToken = String(props.parent_competence ?? "").trim();
    const resolvedParentId =
      aliasToId.get(parentToken.toLowerCase()) ??
      aliasToId.get(slugifyToken(parentToken));
    if (!resolvedParentId) continue;

    const rawSubStatus = String(props.submission_status ?? "draft").toLowerCase();
    const subStatus: AcademyStudentSubNode["status"] =
      rawSubStatus === "mastered"
        ? "mastered"
        : rawSubStatus === "submitted"
          ? "submitted"
          : "draft";
    const handle = String(props.student_handle ?? "@pelajar").trim();
    const list = submissionsByParentId.get(resolvedParentId) ?? [];
    list.push({
      id: node.id,
      studentName: String(props.student_name ?? handle.replace(/^@/, "")),
      studentHandle: handle.startsWith("@") ? handle : `@${handle}`,
      title: node.name.endsWith(".md") || node.name.endsWith(".pdf") ? node.name : `${node.name}.md`,
      status: subStatus,
      kmrId: typeof props.kmr_id === "string" ? props.kmr_id : undefined,
      updatedAt: String(props.updated ?? "Aktif"),
    });
    submissionsByParentId.set(resolvedParentId, list);
  }

  const enforceSequential = academyConfig.enforce_sequential_rps ?? true;

  const parsedNodes: AcademyTreeNode[] = rawCompetences.map((entry, idx) => {
    const { node, props, level, meta } = entry;
    let resolvedPrereqs = entry.rawPrereqs
      .map((tok) => aliasToId.get(tok.toLowerCase()) ?? aliasToId.get(slugifyToken(tok)))
      .filter((id): id is string => Boolean(id) && id !== node.id);

    // Jika enforce_sequential_rps aktif dan simpul non-falsafah belum mendeklarasikan prasyarat,
    // otomatis rangkai ke simpul kurikulum sebelumnya dalam urutan belajar.
    if (enforceSequential && resolvedPrereqs.length === 0 && idx > 0) {
      resolvedPrereqs = [rawCompetences[idx - 1].node.id];
    }

    const prevNodeId = idx > 0 ? rawCompetences[idx - 1].node.id : null;
    const nextNodeId =
      idx < rawCompetences.length - 1 ? rawCompetences[idx + 1].node.id : null;

    const rawStatus = String(props.lms_status ?? "available").toLowerCase();
    const progressOverride = learnerProgress?.[node.id]?.status;
    const declaredStatus: LmsNodeStatus =
      progressOverride === "mastered" || rawStatus === "mastered"
        ? "mastered"
        : rawStatus === "locked"
          ? "locked"
          : "available";

    const quizOptions = asStringList(props.quiz_options);
    const answerNum = Number(props.quiz_answer ?? 0);
    const requiredYaml = asStringList(props.required_yaml);
    const customCode =
      typeof props.study_code === "string" && props.study_code.trim()
        ? props.study_code.trim()
        : typeof props.academy_code === "string" && props.academy_code.trim()
          ? props.academy_code.trim()
          : DEFAULT_LEVEL_LABEL[level];

    return {
      id: node.id,
      level,
      code: customCode,
      title: String(props.title ?? node.name.replace(/\.md$/i, "")),
      parentId: resolvedPrereqs[0] ?? null,
      semester: meta.semester,
      courseCode: meta.courseCode,
      courseFolderId: meta.courseFolderId,
      semesterFolderId: meta.semesterFolderId,
      weekNumber: meta.weekNumber,
      prevNodeId,
      nextNodeId,
      blockingPrerequisiteIds: [],
      firstUnmasteredPrereqId: null,
      duration:
        typeof props.estimated_minutes === "number"
          ? `${props.estimated_minutes} mnt`
          : typeof props.duration === "string"
            ? props.duration
            : "10 mnt",
      prerequisites: resolvedPrereqs,
      initialStatus: declaredStatus,
      summary:
        typeof props.summary === "string" && props.summary.trim()
          ? props.summary
          : extractBodySummary(node.content ?? ""),
      rules: {
        template: String(props.template ?? `modul-${level}`),
        requiredYaml:
          requiredYaml.length > 0
            ? requiredYaml
            : ["academy_level", "lms_status", "prerequisites"],
        maxFiles: academyConfig.max_files_per_submission,
        crud: String(props.crud ?? (level === "instruksi" ? "Append Student Sub-Node" : "Read / Annotate")),
        timeWindow: String(props.time_window ?? academyConfig.time_window),
        zenMode:
          props.zen_mode !== undefined
            ? Boolean(props.zen_mode)
            : level === "rps" || level === "instruksi" || academyConfig.zen_focus_mode,
      },
      studentSubNodes: submissionsByParentId.get(node.id) ?? [],
      quizQuestion: String(
        props.quiz_question ??
          `Konfirmasi penguasaan kompetensi ${DEFAULT_LEVEL_LABEL[level]} (${node.name}):`,
      ),
      quizOptions:
        quizOptions.length >= 2
          ? quizOptions
          : [
              "Memahami prinsip dan memenuhi kriteria prasyarat YAML",
              "Melewati materi tanpa verifikasi",
            ],
      correctOptionIndex: Number.isFinite(answerNum) && answerNum >= 0 ? answerNum : 0,
    };
  });

  // Evaluasi status efektif berbasis DAG prasyarat (cycle-safe)
  const byId = new Map(parsedNodes.map((n) => [n.id, n]));
  const resolvedStatuses: Record<string, LmsNodeStatus> = {};

  const computeStatus = (id: string, stack = new Set<string>()): LmsNodeStatus => {
    if (resolvedStatuses[id]) return resolvedStatuses[id];
    const node = byId.get(id);
    if (!node) return "locked";
    if (stack.has(id)) return "locked";
    stack.add(id);

    if (node.prerequisites.length === 0) {
      const st: LmsNodeStatus = node.initialStatus === "mastered" ? "mastered" : "available";
      resolvedStatuses[id] = st;
      return st;
    }

    const prereqsMastered = node.prerequisites.every(
      (reqId) => computeStatus(reqId, new Set(stack)) === "mastered",
    );
    const st: LmsNodeStatus = !prereqsMastered
      ? "locked"
      : node.initialStatus === "mastered"
        ? "mastered"
        : "available";
    resolvedStatuses[id] = st;
    return st;
  };

  for (const n of parsedNodes) {
    computeStatus(n.id);
  }

  // Temukan simpul prasyarat aktif terdekat yang menahan setiap simpul locked
  const findFirstAvailableAncestor = (startId: string, visited = new Set<string>()): string | null => {
    if (visited.has(startId)) return null;
    visited.add(startId);
    const st = resolvedStatuses[startId];
    if (st === "available" || st === "in_progress" || st === "submitted") return startId;
    const target = byId.get(startId);
    if (!target) return null;
    for (const reqId of target.prerequisites) {
      if (resolvedStatuses[reqId] !== "mastered") {
        const found = findFirstAvailableAncestor(reqId, visited);
        if (found) return found;
        return reqId;
      }
    }
    return null;
  };

  for (const n of parsedNodes) {
    const blocking = n.prerequisites.filter((reqId) => resolvedStatuses[reqId] !== "mastered");
    n.blockingPrerequisiteIds = blocking;
    n.firstUnmasteredPrereqId =
      resolvedStatuses[n.id] === "locked"
        ? findFirstAvailableAncestor(n.id) ?? blocking[0] ?? null
        : null;
  }

  // Rollup progres & status agregat untuk setiap folder (Mata Kuliah & Semester)
  const folderRollups: Record<string, AcademyFolderRollup> = {};
  const folderNodes = vaultNodes.filter((fn) => fn.type === "folder");

  for (const folder of folderNodes) {
    const descendantNodes = parsedNodes.filter((an) => {
      const vNode = nodeById.get(an.id);
      let cur = vNode?.parentId ?? null;
      const seen = new Set<string>();
      while (cur && !seen.has(cur)) {
        if (cur === folder.id) return true;
        seen.add(cur);
        cur = nodeById.get(cur)?.parentId ?? null;
      }
      return false;
    });

    if (descendantNodes.length === 0) continue;

    const masteredCount = descendantNodes.filter(
      (d) => resolvedStatuses[d.id] === "mastered",
    ).length;
    const allLocked = descendantNodes.every((d) => resolvedStatuses[d.id] === "locked");
    const allMastered = masteredCount === descendantNodes.length;
    const firstActive =
      descendantNodes.find((d) => resolvedStatuses[d.id] === "available") ??
      descendantNodes.find((d) => resolvedStatuses[d.id] !== "mastered") ??
      null;

    const isSemesterFolder = /semester[-\s_]*\d+/i.test(folder.name);
    const isCourseFolder =
      !isSemesterFolder &&
      descendantNodes.some((d) => {
        const vNode = nodeById.get(d.id);
        return vNode?.parentId === folder.id && (d.level === "silabus" || d.level === "rps");
      });

    folderRollups[folder.id] = {
      folderId: folder.id,
      status: allMastered ? "mastered" : allLocked ? "locked" : "available",
      masteredCount,
      totalCount: descendantNodes.length,
      firstActiveNodeId: firstActive?.id ?? null,
      isCourseFolder,
      isSemesterFolder,
    };
  }

  return { nodes: parsedNodes, statuses: resolvedStatuses, folderRollups };
}

/** Menghasilkan folder & 5 catatan .md standar Falsafah -> Instruksi di vault aktif. */
export function buildStarterAcademyNodes(
  ownerHandle = "@sidra.owner",
  existingFolderParentId: string | null = null,
): Node[] {
  const ts = Date.now();
  const folderId = `academy-folder-${ts}`;
  const today = new Date().toISOString().slice(0, 10);

  const specs: Array<{
    id: string;
    name: string;
    level: AcademyNodeLevel;
    code: string;
    prereqs: string[];
    lmsStatus: LmsNodeStatus;
    duration: number;
    quizQuestion: string;
    quizOptions: string[];
    quizAnswer: number;
    body: string;
  }> = [
    {
      id: `academy-l1-${ts}`,
      name: "01-Falsafah-Kedaulatan-Pengetahuan",
      level: "falsafah",
      code: "L1 - Falsafah",
      prereqs: [],
      lmsStatus: "mastered",
      duration: 10,
      quizQuestion: "Apa prinsip inti kedaulatan pengetahuan pada Sidra?",
      quizOptions: [
        "Berkas plaintext .md + YAML yang tervalidasi skema terbuka",
        "Format biner tertutup yang bergantung vendor",
      ],
      quizAnswer: 0,
      body: "# Falsafah: Kedaulatan Pengetahuan Plaintext\n\nSetiap artefak belajar disimpan sebagai Markdown `.md` dengan frontmatter YAML yang tervalidasi oleh `.sidra/config.json`.",
    },
    {
      id: `academy-l2-${ts}`,
      name: "02-Kurikulum-Graf-Pengetahuan",
      level: "kurikulum",
      code: "L2 - Kurikulum",
      prereqs: ["01-Falsafah-Kedaulatan-Pengetahuan"],
      lmsStatus: "mastered",
      duration: 15,
      quizQuestion: "Bagaimana hubungan antar modul dalam Kurikulum Academy direpresentasikan?",
      quizOptions: [
        "Directed Acyclic Graph (DAG) prasyarat deterministik",
        "Daftar acak tanpa urutan",
      ],
      quizAnswer: 0,
      body: "# Kurikulum: Rekayasa Graf Pengetahuan\n\nPrasyarat kompetensi disusun sebagai DAG asiklik yang menghubungkan [[01-Falsafah-Kedaulatan-Pengetahuan]] hingga praktik.",
    },
    {
      id: `academy-l3-${ts}`,
      name: "03-Silabus-Topologi-DAG",
      level: "silabus",
      code: "L3 - Silabus",
      prereqs: ["02-Kurikulum-Graf-Pengetahuan"],
      lmsStatus: "available",
      duration: 20,
      quizQuestion: "Mengapa deteksi siklus (Cycle Rejection) krusial pada Silabus DAG?",
      quizOptions: [
        "Mencegah prasyarat saling mengunci melingkar agar alur belajar tercapai",
        "Mempercepat perubahan warna tema",
      ],
      quizAnswer: 0,
      body: "# Silabus: Topologi Graf & Cycle Rejection\n\nMelanjutkan [[02-Kurikulum-Graf-Pengetahuan]], setiap simpul mengevaluasi prasyarat sebelum membuka tahap berikutnya.",
    },
    {
      id: `academy-l4-${ts}`,
      name: "04-RPS-Composite-Solver",
      level: "rps",
      code: "L4 - RPS",
      prereqs: ["03-Silabus-Topologi-DAG"],
      lmsStatus: "locked",
      duration: 25,
      quizQuestion: "Apa peran Two-Pass AABB Solver dalam diagram pembelajaran?",
      quizOptions: [
        "Menjamin tata letak cabang deterministik tanpa tumpang tindih",
        "Mengacak koordinat setiap frame animasi",
      ],
      quizAnswer: 0,
      body: "# RPS: Deterministic Layout & Rubric\n\nLihat dasar pada [[03-Silabus-Topologi-DAG]] sebelum mengerjakan praktikum di [[05-Instruksi-Evaluator-Zen]].",
    },
    {
      id: `academy-l5-${ts}`,
      name: "05-Instruksi-Evaluator-Zen",
      level: "instruksi",
      code: "L5 - Instruksi/Tugas",
      prereqs: ["04-RPS-Composite-Solver"],
      lmsStatus: "locked",
      duration: 30,
      quizQuestion: "Bagaimana karya pembelajar dikirimkan untuk ditinjau pada mode Academy?",
      quizOptions: [
        "Menumbuhkan Living Student Sub-Node (.md) lalu mengirimnya via KMR",
        "Mengirim tangkapan layar tanpa metadata YAML",
      ],
      quizAnswer: 0,
      body: "# Instruksi & Tugas Akhir\n\nTumbuhkan berkas refleksi `.md` sebagai sub-node langsung di bawah simpul RPS/Instruksi dan ajukan sebagai Knowledge Merge Request (KMR).",
    },
  ];

  const folderNode: Node = {
    id: folderId,
    name: "Academy Skill Tree",
    content: "",
    type: "folder",
    parentId: existingFolderParentId,
    depth: existingFolderParentId ? 1 : 0,
    tags: ["academy"],
  };

  const noteNodes: Node[] = specs.map((spec) => {
    const yamlPrereqs =
      spec.prereqs.length > 0
        ? `prerequisites:\n${spec.prereqs.map((p) => `  - ${p}`).join("\n")}`
        : "prerequisites: []";
    const yamlQuizOpts = spec.quizOptions.map((o) => `  - "${o}"`).join("\n");
    const content = [
      "---",
      `title: "${spec.name}"`,
      `author: "${ownerHandle}"`,
      `academy_level: ${spec.level}`,
      `academy_code: "${spec.code}"`,
      `lms_status: ${spec.lmsStatus}`,
      `epistemic_status: ${spec.lmsStatus === "mastered" ? "mastered" : "budding"}`,
      yamlPrereqs,
      `estimated_minutes: ${spec.duration}`,
      `quiz_question: "${spec.quizQuestion}"`,
      `quiz_options:\n${yamlQuizOpts}`,
      `quiz_answer: ${spec.quizAnswer}`,
      `created: ${today}`,
      `license: "CC BY-SA 4.0"`,
      "tags:",
      "  - academy",
      `  - ${spec.level}`,
      "---",
      "",
      spec.body,
    ].join("\n");

    return {
      id: spec.id,
      name: spec.name,
      content,
      type: "file",
      parentId: folderId,
      depth: existingFolderParentId ? 2 : 1,
      tags: ["academy", spec.level],
    };
  });

  return [folderNode, ...noteNodes];
}

export const deriveStudyTreeFromNodes = deriveAcademyTreeFromNodes;
export const buildStarterStudyNodes = buildStarterAcademyNodes;
