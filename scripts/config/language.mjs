// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const language = {};

/// Propriedades iniciais
defineProperties: {
  // Línguas suportadas pelo site
  language.available = [ 'en', 'pt' ];

  // Define língua padrão a ser usada para o site
  language.setDefault = function ( request ) {
    // Validação
    if( m.app.isInDevelopment ) m.oAssert( !request || request instanceof m.http2.Http2ServerRequest );

    // Identificadores
    var preferredLanguage = language.available[ 0 ],
        currentQuality = 0,
        acceptLanguageHeader = request?.headers[ 'accept-language' ],
        userLanguages = acceptLanguageHeader?.split( ',' ) ?? [];

    // Itera por línguas do usuário
    for( let userLanguage of userLanguages ) {
      // Identificadores
      let [ languageName, languageQuality ] = userLanguage.split( ';' );

      // Ajusta nome da língua alvo para que releve apenas parte antes do eventual hífen
      languageName = languageName.split( '-' )[ 0 ];

      // Filtra línguas não suportadas pelo site
      if( !language.available.includes( languageName ) ) continue;

      // Ajusta qualidade da língua alvo para que releve apenas parte numérica
      languageQuality = Number( languageQuality?.slice( 2 ) ?? '1' );

      // Filtra valores de qualidade que não sejam maiores que o atual
      if( languageQuality <= currentQuality ) continue;

      // Atualiza língua de preferência, e valor de qualidade atual
      [ preferredLanguage, currentQuality ] = [ languageName, languageQuality ];
    }

    // Retorna língua de preferência
    return preferredLanguage;
  }
}
