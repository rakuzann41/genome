export type Variant = {
  assembly: "GRCh38";
  chromosome: string;
  position_1based: number;
  ref: string;
  alt: string;
};
export type Upload = {
  id: string;
  assembly: "GRCh38";
  variants: Variant[];
  reference_checked: false;
};
export type Job = {
  explanation_revision: string;
  gnomad_status:
    "pending" | "fetching" | "found" | "not_found" | "unsupported" | "failed";
  gnomad_error: string | null;
  gnomad: Gnomad | null;
  clinvar_status: "pending" | "fetching" | "found" | "not_found" | "failed";
  clinvar_error: string | null;
  clinvar: {
    source: string;
    query_spdi: string;
    retrieved_at: string;
    records: {
      id: string;
      accession: string;
      title: string;
      url: string;
      classifications: {
        kind: string;
        description: string;
        review_status: string | null;
        last_evaluated: string | null;
        conditions: string[];
      }[];
    }[];
  } | null;
  science_revision: string;
  science_status: "pending" | "predicting" | "completed" | "failed";
  science_error: string | null;
  predictions: Prediction | null;
  id: string;
  upload_id: string;
  variant: Variant;
  status: "queued" | "annotating" | "completed" | "failed";
  created_at: string;
  reference_checked: boolean;
  analysis_available: boolean;
  error: string | null;
  vep: {
    source: string;
    record: {
      assembly_name: string;
      most_severe_consequence: string;
      transcript_consequences?: {
        gene_id: string;
        gene_symbol?: string;
        transcript_id: string;
        consequence_terms: string[];
        impact: string;
        hgvsc?: string;
        hgvsp?: string;
      }[];
    };
  } | null;
};
export type GnomadSample = {
  kind: "exome" | "genome";
  ac: number;
  an: number;
  af: number | null;
  filters: string[];
};
export type Gnomad = {
  source: string;
  dataset: string;
  assembly: string;
  variant_id: string;
  retrieved_at: string;
  url?: string;
  samples: GnomadSample[];
};
export type Prediction = {
  target?: {
    gene_id: string;
    symbol: string;
    transcript_id: string;
    strand: number;
    exons: { start: number; end: number }[];
  };
  model: string;
  sdk: string;
  output: string;
  assembly: string;
  start_0based: number;
  end_0based: number;
  position_1based: number;
  aggregation: string;
  conditions: {
    condition: string;
    name: string;
    mode: string;
    metadata: Record<string, string>;
    reference: number[];
    alternate: number[];
    max_abs_delta: number;
    mean_delta: number;
    native_resolution: number;
    gene_metrics?: {
      max_abs_delta: number;
      mean_delta: number;
      relative_change_percent: number | null;
      reference_sum: number;
      alternate_sum: number;
      covered_bases: number;
    };
  }[];
};

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      ...options,
      cache: "no-store",
      headers: { "Content-Type": "application/json", ...options?.headers },
      signal: AbortSignal.timeout(path.endsWith("/explain") ? 60_000 : 15_000),
    });
  } catch {
    throw new Error(
      "Не удалось связаться с сервером. Проверьте подключение и повторите попытку.",
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = data?.error;
    throw new Error(
      error?.message
        ? `${error.line ? `Строка ${error.line}. ` : ""}${error.message}`
        : "Сервер временно недоступен. Повторите попытку.",
    );
  }
  return data as T;
}

export function variantLabel(variant: Variant): string {
  return `${variant.chromosome}:${variant.position_1based.toLocaleString("en-US")} ${variant.ref} → ${variant.alt}`;
}
