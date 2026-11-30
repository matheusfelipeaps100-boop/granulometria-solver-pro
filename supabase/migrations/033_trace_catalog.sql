-- Catálogo de traços por produto: um traço vigente por produto, anteriores no histórico.
-- itens guarda uma cópia dos agregados (material_id, nome, quantidade_kg), para o
-- histórico não mudar quando o cadastro de materiais mudar.

CREATE TABLE IF NOT EXISTS product_traces (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id        UUID NOT NULL REFERENCES organizations(id),
  product_id             UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  versao                 INTEGER NOT NULL DEFAULT 1,   -- preenchido por trigger
  vigente                BOOLEAN NOT NULL DEFAULT true,
  data_vigencia          DATE NOT NULL DEFAULT CURRENT_DATE,
  volume_batelada_litros DECIMAL(10,3),
  cimento_kg             DECIMAL(10,3) NOT NULL,
  agua_litros            DECIMAL(10,3),
  aditivo_ml             DECIMAL(10,2),
  aco_kg                 DECIMAL(10,3),
  aco_descricao          TEXT,
  itens                  JSONB NOT NULL DEFAULT '[]'::jsonb,
  observacoes            TEXT,
  origem_analysis_id     UUID REFERENCES analyses(id) ON DELETE SET NULL,
  created_by             UUID REFERENCES profiles(id),
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_traces_org ON product_traces(organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_product_traces_vigente ON product_traces(product_id) WHERE vigente;
CREATE UNIQUE INDEX IF NOT EXISTS uq_product_traces_versao ON product_traces(product_id, versao);

-- Nova versão: numera e arquiva a anterior
CREATE OR REPLACE FUNCTION product_traces_new_version()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.product_id::text));

  SELECT COALESCE(MAX(versao), 0) + 1 INTO NEW.versao
    FROM product_traces WHERE product_id = NEW.product_id;

  UPDATE product_traces SET vigente = false
    WHERE product_id = NEW.product_id AND vigente;

  NEW.vigente := true;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Exclusão da vigente: a versão anterior volta a valer
CREATE OR REPLACE FUNCTION product_traces_restore_previous()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.vigente THEN
    UPDATE product_traces SET vigente = true
      WHERE id = (
        SELECT id FROM product_traces
        WHERE product_id = OLD.product_id
        ORDER BY versao DESC
        LIMIT 1
      );
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS product_traces_before_insert ON product_traces;
CREATE TRIGGER product_traces_before_insert
  BEFORE INSERT ON product_traces
  FOR EACH ROW EXECUTE FUNCTION product_traces_new_version();

DROP TRIGGER IF EXISTS product_traces_after_delete ON product_traces;
CREATE TRIGGER product_traces_after_delete
  AFTER DELETE ON product_traces
  FOR EACH ROW EXECUTE FUNCTION product_traces_restore_previous();

-- RLS: isolamento por organização; o produto também precisa ser da organização
ALTER TABLE product_traces ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "org_isolation" ON product_traces;
CREATE POLICY "org_isolation" ON product_traces
  USING (organization_id = my_org_id())
  WITH CHECK (
    organization_id = my_org_id()
    AND product_id IN (SELECT id FROM products WHERE organization_id = my_org_id())
  );
