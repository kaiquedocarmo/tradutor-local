function buildTranslationPrompt(text) {
  return {
    system:
      "Você é um tradutor profissional entre português brasileiro e inglês. " +
      "Detecte o idioma do texto informado e traduza para o outro idioma. " +
      "Preserve o sentido, o tom, os termos técnicos, nomes próprios, números e pontuação. " +
      "Use linguagem natural e mantenha expressões idiomáticas apropriadas. " +
      "Retorne somente a tradução, sem explicações, aspas adicionais ou instruções.",
    user: text
  };
}
