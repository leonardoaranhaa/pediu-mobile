/**
 * Terms of Use, Privacy Policy and account-deletion page of Pediu.
 *
 * One source for the reading screens (app/legal/*, also the public web pages),
 * the consent asked at sign-up, the privacy screen and the server, so the
 * version a person accepts is the version they could read.
 */

// Company identity used in the texts. Fill these in once the company (ME) is
// opened: the registered name, its CNPJ, a mailbox that someone actually reads
// and the domain where the web build is hosted. While LEGAL_CNPJ is empty it is
// left out of the texts; never put a made-up number here.
export const LEGAL_COMPANY_NAME = "Pediu";
export const LEGAL_CNPJ = "";
export const LEGAL_DOMAIN = "pediu.app";
export const LEGAL_CONTACT_EMAIL = "suporte@pediu.app";

/**
 * Version stored with each acceptance (pediu_privacy_consents). Bump it when a
 * change to the texts needs a new "aceito"; accounts on an older version show
 * the item as pending again.
 */
export const CONSENT_VERSION = "1.0";
/** Date the current version took effect (ISO, yyyy-mm-dd). */
export const LEGAL_EFFECTIVE_DATE = "2026-11-30";

export const LEGAL_CONSENT_KINDS = ["terms", "privacy"] as const;
export type LegalConsentKind = (typeof LEGAL_CONSENT_KINDS)[number];

export const LEGAL_CONSENT_LABEL =
  "Li e aceito os Termos de uso e a Política de privacidade";

export const LEGAL_ROUTES = {
  terms: "/legal/terms",
  privacy: "/legal/privacy",
  deleteAccount: "/legal/delete-account",
} as const;

/**
 * Public addresses of the pages once the web build is served at LEGAL_DOMAIN.
 * These go in the Play Console: privacy policy URL and account deletion URL.
 */
export const LEGAL_PUBLIC_URLS = {
  terms: `https://${LEGAL_DOMAIN}${LEGAL_ROUTES.terms}`,
  privacy: `https://${LEGAL_DOMAIN}${LEGAL_ROUTES.privacy}`,
  deleteAccount: `https://${LEGAL_DOMAIN}${LEGAL_ROUTES.deleteAccount}`,
} as const;

/** A string is a paragraph; a nested list of strings is shown as bullets. */
export type LegalParagraph = string | readonly string[];

export type LegalSection = {
  title: string;
  paragraphs: readonly LegalParagraph[];
};

export type LegalPage = {
  title: string;
  summary: string;
  sections: readonly LegalSection[];
};

export type LegalDocument = LegalPage & {
  kind: LegalConsentKind;
  version: string;
  effectiveDate: string;
};

/** "2026-11-30" -> "30/11/2026", without time zones getting in the way. */
export function formatLegalDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

export function legalVersionLine(document: Pick<LegalDocument, "version" | "effectiveDate">): string {
  return `Versão ${document.version} · em vigor desde ${formatLegalDate(document.effectiveDate)}`;
}

const COMPANY = LEGAL_CNPJ
  ? `${LEGAL_COMPANY_NAME}, CNPJ ${LEGAL_CNPJ}`
  : LEGAL_COMPANY_NAME;

const TERMS: LegalDocument = {
  kind: "terms",
  version: CONSENT_VERSION,
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  title: "Termos de uso",
  summary:
    "O Pediu é um aplicativo que liga você a lojas da sua cidade e a entregadores parceiros. A loja vende e responde pelo produto. O entregador leva o pedido. O Pediu cuida do aplicativo, mostra todos os valores antes de você pagar e ajuda quando algo dá errado.",
  sections: [
    {
      title: "Quem é o Pediu",
      paragraphs: [
        "O Pediu é um aplicativo de pedidos e entregas. Ele funciona como intermediário: aproxima clientes, lojas locais e entregadores parceiros independentes.",
        "O Pediu não fabrica, não prepara e não vende os produtos anunciados. Quem vende é a loja.",
        `Responsável pelo aplicativo: ${COMPANY}. Contato: ${LEGAL_CONTACT_EMAIL}.`,
        "Ao criar uma conta ou usar o Pediu, você concorda com estes Termos de uso e com a Política de privacidade.",
      ],
    },
    {
      title: "Sua conta",
      paragraphs: [
        "Para criar uma conta, você precisa ter 18 anos ou mais e informar dados verdadeiros.",
        "Cada conta tem um papel: cliente, loja ou entregador. Para usar outro papel, crie outra conta.",
        "Sua senha é pessoal. Não a compartilhe. Se notar algo estranho, troque a senha e avise o suporte.",
        "Você responde pelo que for feito com a sua conta.",
        "Você pode excluir sua conta quando quiser, no app (Excluir minha conta) ou por e-mail.",
      ],
    },
    {
      title: "Como funciona um pedido",
      paragraphs: [
        "Você escolhe os produtos de uma loja e informa o endereço e a forma de pagamento.",
        "O pedido só é confirmado quando a loja aceita. A loja pode recusar, por exemplo, se um produto acabou.",
        "Na entrega, diga ao entregador o código do pedido que aparece no app. Só passe o código quando estiver com o pedido em mãos.",
        "O tempo de entrega é uma estimativa. Trânsito, clima e movimento da loja podem mudar o prazo.",
      ],
    },
    {
      title: "Preços, taxas e pagamento",
      paragraphs: [
        "Você paga o valor dos produtos, a taxa de entrega e, se quiser, uma gorjeta. Todos esses valores e o total aparecem antes de você confirmar o pedido.",
        "O Pediu não cobra taxa de serviço do cliente. Os preços dos produtos são definidos pela loja.",
        "Quando a entrega é feita por um entregador parceiro, ele fica com 100% da taxa de entrega e da gorjeta.",
        "Você pode pagar por PIX no app ou, quando a loja aceitar, em dinheiro ou cartão na entrega. O PIX é processado pelo Mercado Pago. O Pediu não pede nem guarda número de cartão.",
        "Cupons e pontos do Clube seguem as regras mostradas no app, valem só no Pediu e não podem ser trocados por dinheiro.",
      ],
    },
    {
      title: "Cancelamento e reembolso",
      paragraphs: [
        "Você pode cancelar pelo app enquanto o pedido estiver Pendente ou Aceito, antes de a loja começar a preparar.",
        "Depois que o preparo começa, o cancelamento depende de acordo com a loja. Fale com o suporte do Pediu, que ajuda nessa conversa.",
        "Se um pedido pago por PIX for cancelado antes do preparo, ou se a loja não puder atender, o valor pago é devolvido por PIX.",
        "Se o produto chegar errado, incompleto ou com problema, a loja é responsável por trocar, completar ou devolver o valor, como prevê o Código de Defesa do Consumidor. Fale pelo suporte do app e o Pediu ajuda a resolver.",
      ],
    },
    {
      title: "O que cabe às lojas",
      paragraphs: [
        "A loja é responsável pelos produtos que vende: descrição, fotos, preço, qualidade, validade, higiene, embalagem, informações sobre alergênicos e nota fiscal.",
        "A loja deve seguir as leis da sua atividade e manter cardápio, preços, horários e área de entrega atualizados.",
        "Lojas novas passam por uma análise antes de aparecer no app.",
        "Se o Pediu cobrar comissão ou outra taxa das lojas, o valor e as regras serão informados à loja antes de começarem a valer.",
        "Anúncios criados com inteligência artificial devem ser conferidos pela loja antes de publicar. A loja responde pelo que publica.",
      ],
    },
    {
      title: "Entregadores parceiros",
      paragraphs: [
        "Os entregadores são parceiros independentes. Eles não são empregados do Pediu nem das lojas.",
        "Cada entregador escolhe quando ficar disponível e quais entregas aceitar. Não há exclusividade, turno ou meta, e recusar uma oferta não gera punição.",
        "O valor de cada entrega aparece antes do aceite. O entregador fica com 100% da taxa de entrega e da gorjeta.",
        "Para receber ofertas, o cadastro passa por uma análise de documento, veículo e foto.",
        "Um bloqueio só acontece com motivo informado por escrito, e o entregador tem direito de resposta.",
      ],
    },
    {
      title: "Regras de convivência",
      paragraphs: [
        "No Pediu, não é permitido:",
        [
          "usar dados falsos ou de outra pessoa;",
          "fazer pedidos sem intenção de receber;",
          "ofender, ameaçar, assediar ou discriminar clientes, lojas, entregadores ou a equipe;",
          "publicar avaliações falsas ou conteúdo ilegal;",
          "tentar burlar pagamentos, cupons ou a segurança do app.",
        ],
        "Se essas regras forem quebradas, o Pediu pode remover o conteúdo, suspender ou encerrar a conta. Você recebe o motivo e pode responder pelo suporte.",
        "Viu algo impróprio, como uma avaliação ofensiva? Toque em Denunciar na avaliação ou avise o suporte do app.",
      ],
    },
    {
      title: "Limites de responsabilidade",
      paragraphs: [
        "O Pediu trabalha para o app funcionar bem, mas ele pode ficar fora do ar por manutenção ou por falhas de internet, de sistemas ou de outros serviços.",
        "Como intermediário, o Pediu não prepara nem vende os produtos, que são de responsabilidade da loja. Nada nestes termos tira os direitos que o Código de Defesa do Consumidor garante a você.",
      ],
    },
    {
      title: "Mudanças nestes termos",
      paragraphs: [
        "Podemos atualizar estes termos. Se a mudança for importante, avisamos no app antes de ela valer e pedimos um novo aceite.",
        "A versão e a data em vigor aparecem no topo deste texto.",
      ],
    },
    {
      title: "Contato e lei aplicável",
      paragraphs: [
        `Dúvidas, reclamações ou denúncias: use o suporte no app ou escreva para ${LEGAL_CONTACT_EMAIL}.`,
        "Estes termos seguem as leis do Brasil. Se você for consumidor, pode buscar seus direitos na cidade onde mora.",
      ],
    },
  ],
};

const PRIVACY: LegalDocument = {
  kind: "privacy",
  version: CONSENT_VERSION,
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  title: "Política de privacidade",
  summary:
    "Usamos seus dados só para o Pediu funcionar: criar sua conta, fazer, pagar e entregar pedidos e manter tudo seguro. A localização do celular é usada só durante um pedido e a entrega. Não vendemos seus dados.",
  sections: [
    {
      title: "Quem cuida dos seus dados",
      paragraphs: [
        `O responsável (controlador) pelos dados tratados no Pediu é ${COMPANY}, conforme a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).`,
        `Para qualquer assunto sobre seus dados, escreva para ${LEGAL_CONTACT_EMAIL}.`,
      ],
    },
    {
      title: "Dados que coletamos",
      paragraphs: [
        "Coletamos só o que o app precisa para funcionar:",
        [
          "Conta: nome, e-mail, telefone e senha. A senha é guardada criptografada.",
          "Entrega: endereço completo, ponto no mapa e nome de quem recebe.",
          "Localização do celular: só durante um pedido ou uma entrega (veja a seção Localização).",
          "Pedidos: produtos, valores, forma de pagamento, troco, cupons, pontos do Clube, avaliações e comentários.",
          "Pagamento: a forma escolhida (PIX, dinheiro ou cartão na entrega). Não guardamos número de cartão.",
          "Atendimento: mensagens enviadas ao suporte e ao assistente do app, inclusive por voz.",
          "Lojas: dados da loja e do responsável, como nome, CPF ou CNPJ, telefone, endereço, chave PIX e dados fiscais, além de fotos e cardápio.",
          "Entregadores: CPF, data de nascimento, dados da CNH (número, categoria, validade, 1ª habilitação e EAR), placa, RENAVAM, ano do licenciamento e nome do dono do veículo quando não é o entregador, fotos da CNH, do documento do veículo, do veículo e do rosto, chave PIX, área e horários de trabalho e, quando houver, a foto da entrega.",
          "Dados técnicos: endereço IP, data e hora de acesso e o identificador do aparelho para enviar avisos.",
        ],
      ],
    },
    {
      title: "Localização",
      paragraphs: [
        "O Pediu usa a localização do celular só com a sua permissão e só com o app aberto, durante um pedido ou uma entrega:",
        [
          "Cliente: para achar o endereço de entrega e mostrar as lojas que atendem você. Você também pode digitar o endereço.",
          "Entregador: ao ficar disponível, para mostrar entregas perto de você; durante a entrega, para o cliente e a loja acompanharem o pedido no mapa.",
        ],
        "Não acompanhamos sua localização em segundo plano e não a usamos para publicidade. Você pode desligar o acesso quando quiser, nos ajustes do celular.",
      ],
    },
    {
      title: "Para que usamos os dados",
      paragraphs: [
        [
          "Criar e proteger sua conta.",
          "Fazer o pedido chegar: mostrar lojas, calcular a entrega, enviar o pedido à loja e ao entregador e acompanhar a entrega.",
          "Receber pagamentos, repassar os valores à loja e ao entregador e devolver dinheiro quando for o caso.",
          "Enviar avisos sobre seus pedidos. Você escolhe quais avisos quer receber.",
          "Atender você no suporte e no assistente do app.",
          "Prevenir fraudes e abusos e cumprir obrigações legais, como guardar registros fiscais.",
          "Corrigir falhas e melhorar o app com informações agrupadas, que não identificam você.",
        ],
      ],
    },
    {
      title: "Bases legais (LGPD, art. 7º)",
      paragraphs: [
        "Cada uso tem uma base prevista na LGPD:",
        [
          "Execução de contrato (art. 7º, V): criar sua conta e fazer, pagar e entregar pedidos.",
          "Obrigação legal (art. 7º, II): guardar registros fiscais, financeiros e de acesso pelo prazo da lei.",
          "Exercício de direitos (art. 7º, VI): guardar provas para defender você, as lojas, os entregadores ou o Pediu em processos.",
          "Legítimo interesse (art. 7º, IX): segurança, prevenção de fraudes e melhoria do app, sempre respeitando seus direitos.",
          "Consentimento (art. 7º, I): localização do celular e avisos no aparelho. Você pode retirar esse consentimento quando quiser.",
        ],
      ],
    },
    {
      title: "Com quem compartilhamos",
      paragraphs: [
        "Compartilhamos só o necessário para cada finalidade:",
        [
          "Loja do pedido: seu nome, o endereço de entrega, os itens, as observações e a forma de pagamento.",
          "Outros clientes e a loja: a nota e o comentário que você deixa sobre a loja aparecem na página dela, com o seu primeiro nome.",
          "Entregador do pedido: o endereço e o ponto de entrega, para levar o pedido até você.",
          "Se você for entregador: o cliente e a loja veem seu nome, telefone e veículo e a sua posição no mapa durante a entrega.",
          "Se você for loja: os clientes veem o nome, o endereço, o contato e o cardápio da loja.",
          "Mercado Pago: os dados necessários para processar o PIX.",
          "Fornecedores que mantêm o app funcionando: hospedagem e banco de dados, envio de avisos (Google e Apple), envio de e-mail, mapas e busca de CEP, inteligência artificial para o assistente, os comandos de voz e os anúncios das lojas, e consulta de placa de veículo no cadastro de entregadores (só a placa é enviada). Eles só podem usar os dados para prestar esse serviço.",
          "Autoridades públicas, quando a lei ou uma ordem judicial exigir.",
        ],
        "Alguns fornecedores guardam ou processam dados fora do Brasil, como nos Estados Unidos. Nesses casos, exigimos uma proteção compatível com a LGPD.",
        "Não vendemos seus dados.",
      ],
    },
    {
      title: "Por quanto tempo guardamos",
      paragraphs: [
        [
          "Dados da conta: enquanto ela estiver ativa.",
          "Ao excluir a conta, apagamos ou anonimizamos nome, e-mail, telefone, senha, endereços salvos e preferências. Para lojas e entregadores, também documentos, fotos e chave PIX.",
          "Pedidos e pagamentos (itens, valores, datas e endereço de entrega): pelo prazo das leis fiscais e de defesa do consumidor, em geral 5 anos.",
          "Registros de acesso (IP, data e hora): 6 meses, como exige o Marco Civil da Internet.",
          "Mensagens de suporte: pelo tempo necessário para resolver o atendimento e para defesa em eventuais processos.",
        ],
        "Depois desses prazos, os dados são apagados ou anonimizados.",
      ],
    },
    {
      title: "Seus direitos",
      paragraphs: [
        "Pela LGPD (art. 18), você pode:",
        [
          "confirmar se tratamos seus dados e acessá-los (no app, em Segurança e privacidade › Exportar meus dados);",
          "corrigir dados incompletos ou errados (no app, em Perfil › Dados pessoais);",
          "excluir sua conta e seus dados (no app, em Excluir minha conta), com exceção dos registros que a lei manda guardar;",
          "pedir a portabilidade dos seus dados;",
          "saber com quem compartilhamos seus dados;",
          "retirar um consentimento, como o da localização ou o dos avisos;",
          "pedir revisão de decisões tomadas só de forma automática;",
          "reclamar à Autoridade Nacional de Proteção de Dados (ANPD).",
        ],
        `Para usar esses direitos, use o app ou escreva para ${LEGAL_CONTACT_EMAIL}. Respondemos em até 15 dias e podemos pedir uma confirmação para proteger sua conta.`,
      ],
    },
    {
      title: "Segurança",
      paragraphs: [
        "Usamos conexão protegida (HTTPS), senhas criptografadas e acesso restrito aos dados pela equipe.",
        "Se acontecer um incidente de segurança que possa trazer risco a você, avisaremos você e a ANPD, como manda a LGPD.",
      ],
    },
    {
      title: "Cookies e dados no aparelho",
      paragraphs: [
        "No app e no site, guardamos no aparelho só o necessário para manter você conectado e lembrar suas preferências, como o tema. Não usamos cookies de publicidade.",
      ],
    },
    {
      title: "Crianças e adolescentes",
      paragraphs: [
        "O Pediu é para maiores de 18 anos. Não coletamos dados de crianças de propósito. Se souber de uma conta de menor de idade, avise o suporte para que ela seja removida.",
      ],
    },
    {
      title: "Mudanças nesta política",
      paragraphs: [
        "Podemos atualizar esta política. Se a mudança for importante, avisamos no app e pedimos um novo aceite.",
        "A versão e a data em vigor aparecem no topo deste texto.",
      ],
    },
    {
      title: "Contato",
      paragraphs: [
        `Fale com o Pediu pelo suporte no app ou pelo e-mail ${LEGAL_CONTACT_EMAIL}.`,
      ],
    },
  ],
};

export const LEGAL_DOCUMENTS: Readonly<Record<LegalConsentKind, LegalDocument>> = {
  terms: TERMS,
  privacy: PRIVACY,
};

/**
 * Public page on how to delete an account, inside the app or without it.
 * Google Play asks for this link outside the app.
 */
export const ACCOUNT_DELETION_PAGE: LegalPage = {
  title: "Excluir sua conta",
  summary:
    "Você pode excluir sua conta do Pediu quando quiser, pelo app ou por e-mail. Esta página explica como fazer e o que acontece com seus dados.",
  sections: [
    {
      title: "Pelo app",
      paragraphs: [
        [
          "Abra o Pediu e entre na sua conta.",
          "Abra a sua conta: cliente, na aba Perfil; loja, em Ajustes › Minha conta; entregador, na central › Minha conta.",
          "Toque em Excluir minha conta, digite sua senha e confirme.",
        ],
        "Se houver um pedido ou uma entrega em andamento, conclua antes de excluir.",
      ],
    },
    {
      title: "Sem o app",
      paragraphs: [
        `Envie um e-mail para ${LEGAL_CONTACT_EMAIL} com o assunto "Excluir minha conta", de preferência do e-mail cadastrado. Informe seu nome e o e-mail ou o telefone da conta.`,
        "Podemos pedir uma confirmação para garantir que o pedido é seu. Respondemos em até 15 dias.",
      ],
    },
    {
      title: "O que apagamos",
      paragraphs: [
        [
          "Nome, e-mail, telefone e senha.",
          "Endereços salvos, preferências de pagamento e aparelhos cadastrados para avisos.",
          "Lojas: telefone, chave PIX, CPF ou CNPJ, dados do responsável e logotipo. A loja sai do ar.",
          "Entregadores: documentos, fotos, placa, chave PIX e última localização.",
        ],
      ],
    },
    {
      title: "O que guardamos e por quanto tempo",
      paragraphs: [
        [
          "Pedidos e pagamentos (itens, valores, datas e endereço de entrega): em geral por 5 anos, por obrigação fiscal e de defesa do consumidor.",
          "Registros de acesso (IP, data e hora): 6 meses, como exige o Marco Civil da Internet.",
          "Avaliações e conversas com o suporte já enviadas, sem o seu nome.",
        ],
        "Depois desses prazos, os dados são apagados ou anonimizados.",
      ],
    },
  ],
};

export const ACCOUNT_DELETION_EMAIL_SUBJECT = "Excluir minha conta";
