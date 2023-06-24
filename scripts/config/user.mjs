// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const user = {};

/// Propriedades iniciais
defineProperties: {
  // Nome de usuário a apontar usuários não autenticados
  user.gobalName = 'guest';

  // Estatísticas de usuários relativas a partidas
  user.matchStats = {
    total: 0, wins: 0, draws: 0, losses: 0, unfinished: 0
  };

  // Atualiza data de acesso do arquivo do usuário passado, ou o cria caso ele não exista
  user.touch = async function ( request, userName = request.authUser ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( userName && typeof userName == 'string' );
    }

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`;

    // Modifica arquivo do usuário alvo, quando já existente
    try {
      // Identificadores
      let fileStats = await m.fileSystem.stat( userFile ),
          modifiedDate = fileStats.mtime,
          accessDate = new Date();

      // Realiza alteração da data de acesso do arquivo do usuário
      await m.fileSystem.utimes( userFile, accessDate, modifiedDate );
    }
    // Para caso arquivo do usuário ainda não exista
    catch( error ) {
      // Cria arquivo do usuário
      await this.create( request, userName );
    }

    // Retorna nome do usuário
    return userName;
  }

  // Gera novo usuário
  user.create = async function ( request, userName = request.authUser ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( request instanceof m.http.IncomingMessage );
      m.assert( userName && typeof userName == 'string' );
    }

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`,
        userData = {
          name: userName,
          photo: m.uri.defaultUserPhoto,
          created: ( new Date() ).toISOString(),
          language: m.language.setDefault( request ),
          ranking: Object.fromEntries( [ 'rating', 'rd', 'vol' ].map( key => [ key, m.ranking.defaultSettings[ key ] ] ) ),
          decks: m.storage.starterDecks,
          matches: this.matchStats,
          preferences: {
            audioVolume: {
              soundTracks: .25,
              soundEffects: .1
            }
          }
        };

    // Cria arquivo do usuário
    await m.fileSystem.writeFile( userFile, JSON.stringify( userData ) );

    // Retorna nome do usuário
    return userName;
  }

  // Adiciona mistura para gerenciamento de arquivos
  Object.assign( user, m.jsonFileManager.call( user, m.uri.usersDir, { isToManageDecks: true } ) );
}
