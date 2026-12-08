-- Faixa de referência (DNA) usada na granulometria de cada traço do catálogo.
-- As peneiras de cada material ficam dentro de product_traces.itens (JSONB).
ALTER TABLE product_traces
  ADD COLUMN IF NOT EXISTS dna_selecionado TEXT,
  ADD COLUMN IF NOT EXISTS limites_curva   JSONB;
