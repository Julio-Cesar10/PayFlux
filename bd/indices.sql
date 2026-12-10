-- PayFlux: índices para consultas frequentes (executado a cada início; idempotente).
CREATE INDEX IF NOT EXISTS ix_lanc_dia ON lancamentos(dia);
CREATE INDEX IF NOT EXISTS ix_lanc_caixa ON lancamentos(caixa_id);
CREATE INDEX IF NOT EXISTS ix_lanc_tipo_dia ON lancamentos(tipo, natureza, estornado, dia);
CREATE INDEX IF NOT EXISTS ix_caixas_fechado ON caixas(fechado_em);
CREATE INDEX IF NOT EXISTS ix_pagamentos_conta ON pagamentos(conta_id);
CREATE INDEX IF NOT EXISTS ix_recebimentos_conta ON recebimentos(conta_id);
CREATE INDEX IF NOT EXISTS ix_cp_vencimento ON contas_pagar(vencimento);
CREATE INDEX IF NOT EXISTS ix_cr_vencimento ON contas_receber(vencimento);
CREATE INDEX IF NOT EXISTS ix_cr_venda ON contas_receber(data_venda);
CREATE INDEX IF NOT EXISTS ix_folha_itens_folha ON folha_itens(folha_id);
CREATE INDEX IF NOT EXISTS ix_eventos_folha ON eventos_folha(folha_id, funcionario_id);
CREATE INDEX IF NOT EXISTS ix_auditoria_quando ON auditoria(quando);
CREATE UNIQUE INDEX IF NOT EXISTS ux_func_cpf_indice ON funcionarios(cpf_indice);
