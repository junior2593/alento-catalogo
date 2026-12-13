/* Endereço do ALENTO PEDIDOS (Apps Script) de onde o site lê estoque e preços. */
window.CATALOGO_API = "https://script.google.com/macros/s/AKfycbwlVKVaDPE1JIthCmSdaa1ilCfTDbU0x7uj6CkYzTya6Y_AgmpndwzyfbHcUfME9tmfoA/exec";

/* CatálogoPro (catalogopro.app): o site também mostra, ao vivo, as camisas ativas de lá.
   Camisa arquivada lá some daqui sozinha. Os tamanhos são os marcados lá (sem quantidade).
   Preço: o do campo preco da camisa no CatálogoPro; vazio, o padrão abaixo. Deixe null para mostrar "Consulte".
   Para desligar, troque app por "". */
window.CATALOGOPRO = {
  app: "69386f6ce9fe29121d66f65f",
  /* true: o site mostra só as camisas do CatálogoPro (as da lista do fornecedor com estoque no ALENTO PEDIDOS ficam de fora).
     false: mostra as duas. */
  somente: true,
  /* Preço quando a camisa não tem preço no CatálogoPro. Jogador = "Jogador" no nome; infantil = conjunto infantil
     ou só tamanhos de criança; torcedor = todo o resto (inclui feminina, retrô, goleiro, treino, pré-jogo). */
  precos: { torcedor: 150, jogador: 180, infantil: 180 }
};

/* Personalização com nome e número na tela da camisa: valor somado ao preço da camisa
   e o prazo avisado logo abaixo dos campos. Troque preco por null para tirar a opção do site. */
window.PERSONALIZACAO = { preco: 60, prazo: "3 a 5 dias" };

/* Aviso que abre ao entrar no catálogo (uma vez por visita). Troque ativo por false para desligar.
   O desconto do Pix não é aplicado no carrinho: é dado na hora de fechar o pedido. */
window.AVISO = {
  ativo: true,
  titulo: "Camisas",
  destaque: "Tailandesas",
  faixa: "Pronta entrega",
  desconto: "+10%",
  descontoTexto: "de desconto no Pix",
  extras: ["Personalize com nome e número", "Entregamos para todo o Brasil"],
  botao: "Ver camisas"
};
