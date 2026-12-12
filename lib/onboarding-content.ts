import type { MascotReaction } from "@/lib/mascot-scenes";

export type OnboardingSlide = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  reaction: MascotReaction;
  speech: string;
};

export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    id: "peca",
    eyebrow: "PEÇA",
    title: "Tudo o que você precisa, em um só lugar.",
    body: "Restaurantes, mercados, farmácias e serviços perto de você. Com um toque, o pedido sai.",
    reaction: "hungry",
    speech: "Snif, snif… já tô com fome! Vamos pedir algo gostoso?",
  },
  {
    id: "acompanhe",
    eyebrow: "ACOMPANHE",
    title: "Seu pedido do começo ao fim.",
    body: "Atualizações em tempo real e o caminho da entrega no mapa. Sem surpresa na porta.",
    reaction: "curious",
    speech: "Estou de olho no caminho. Já já chega quentinho!",
  },
  {
    id: "venda",
    // Couriers are told about delivering too, not only stores about selling (R3-05).
    eyebrow: "VENDA OU ENTREGUE",
    title: "Venda ou faça entregas com o Pediu.",
    body: "Lojas têm catálogo, pedidos, clientes e anúncios com IA. De moto, bicicleta ou carro, você faz entregas na cidade e fica com a taxa de cada corrida.",
    reaction: "happy",
    speech: "Obaaa! Hora de vender, entregar e brilhar!",
  },
  {
    id: "seu-pediu",
    eyebrow: "SEU PEDIU",
    title: "O Pediu se adapta a você.",
    body: "Escolha temas, personalize o mascote e descubra vantagens exclusivas. É o seu jeito de pedir.",
    reaction: "celebrate",
    speech: "Estou dançando porque você chegou! Bora começar?",
  },
];
