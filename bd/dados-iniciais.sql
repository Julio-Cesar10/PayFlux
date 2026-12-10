-- PayFlux: dados iniciais (executado a cada início; não duplica registros).
INSERT OR IGNORE INTO formas_pagamento(nome) VALUES ('Dinheiro'),('PIX'),('Cartão de débito'),('Cartão de crédito'),('Boleto');
INSERT OR IGNORE INTO categorias(nome,tipo) VALUES ('Vendas','receita'),('Outros recebimentos','receita'),('Fornecedores','despesa'),('Aluguel','despesa'),
  ('Energia e água','despesa'),('Salários','despesa'),('Impostos','despesa'),('Outras despesas','despesa');
INSERT OR IGNORE INTO config(chave,valor,alterado_em) VALUES
  ('loja','O Rei dos Salgados',datetime('now','localtime')),('prazo_maximo_dias','30',datetime('now','localtime')),('juros_mes_pct','1',datetime('now','localtime')),
  ('multa_pct','2',datetime('now','localtime')),('irrf_deducao_dependente','18959',datetime('now','localtime')),('fgts_pct','8',datetime('now','localtime'));
-- VALORES DE EXEMPLO (tabelas de 2025, em centavos). O gestor deve conferir e atualizar com o contador em Configurações.
INSERT INTO tabelas_encargos(nome,faixa_ate,aliquota,deducao)
  SELECT column1,column2,column3,column4 FROM (VALUES
    ('INSS',151800,7.5,0),('INSS',279388,9,0),('INSS',419083,12,0),('INSS',815741,14,0),
    ('IRRF',225920,0,0),('IRRF',282665,7.5,16944),('IRRF',375105,15,38144),('IRRF',466468,22.5,66277),('IRRF',99999999999,27.5,89600))
  WHERE NOT EXISTS (SELECT 1 FROM tabelas_encargos);
