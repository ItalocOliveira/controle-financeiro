/** Biblioteca curada de ícones de categoria (nomes do Lucide). Compartilhada entre servidor e UI. */
export const ICONES_CATEGORIA = [
  "house", "shopping-cart", "utensils", "car", "fuel", "heart-pulse", "clapperboard", "gamepad-2",
  "scissors", "plane", "graduation-cap", "lightbulb", "repeat", "wifi", "zap", "code", "server",
  "sparkles", "laptop", "briefcase", "receipt", "calculator", "hand-coins", "piggy-bank", "landmark",
  "credit-card", "calendar-clock", "gift", "paw-print", "circle-ellipsis",
] as const;
export type IconeCategoria = (typeof ICONES_CATEGORIA)[number];

export const ROTULO_ICONE: Record<IconeCategoria, string> = {
  house: "Moradia", "shopping-cart": "Mercado", utensils: "Alimentação", car: "Transporte",
  fuel: "Combustível", "heart-pulse": "Saúde", clapperboard: "Lazer", "gamepad-2": "Jogos",
  scissors: "Beleza", plane: "Viagem", "graduation-cap": "Educação", lightbulb: "Mentoria",
  repeat: "Assinaturas", wifi: "Internet", zap: "Energia", code: "Software", server: "Infraestrutura",
  sparkles: "IA", laptop: "Equipamentos", briefcase: "Trabalho", receipt: "Impostos",
  calculator: "Contador", "hand-coins": "Dívidas", "piggy-bank": "Reserva", landmark: "Banco",
  "credit-card": "Cartão", "calendar-clock": "Parcelamento", gift: "Presentes", "paw-print": "Pets",
  "circle-ellipsis": "Outros",
};
