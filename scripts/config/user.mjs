// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const user = {};

/// Propriedades iniciais
defineProperties: {
  // Nome de usuário a apontar usuários não autenticados
  user.gobalName = 'guest';

  // Atualiza data de acesso do arquivo do usuário passado, ou o cria caso ele não exista
  user.touch = async function ( userName, request ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( userName && typeof userName == 'string' );
      m.assert( request instanceof m.http.IncomingMessage );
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
      await this.create( userName, request );
    }

    // Retorna nome do usuário
    return userName;
  }

  // Gera novo usuário
  user.create = async function ( userName, request ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( userName && typeof userName == 'string' );
      m.assert( request instanceof m.http.IncomingMessage );
    }

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`,
        userData = {
          name: userName,
          photo: m.uri.defaultUserPhoto,
          language: m.language.setDefault( request ),
          decks: m.storage.starterDecks
        };

    // Cria arquivo do usuário
    await m.fileSystem.writeFile( userFile, JSON.stringify( userData ) );

    // Retorna nome do usuário
    return userName;
  }

  // Retorna dados do usuário passado
  user.get = async function ( userName ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( userName && typeof userName == 'string' );

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`,
        userData = await m.fileSystem.readFile( userFile, 'utf8' );

    // Retorna dados do usuário em um objeto literal
    return JSON.parse( userData );
  }

  // Adiciona novos dados ao arquivo do usuário passado
  user.set = async function ( userName, dataObject ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( userName && typeof userName == 'string' );
      m.assert( dataObject?.constructor == Object );
    }

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`,
        userData = await this.get( userName );

    // Atribui propriedades passadas a dados do usuário
    Object.oSetProperties( userData, dataObject );

    // Inseri no arquivo do usuário seus dados atualizados
    await m.fileSystem.writeFile( userFile, JSON.stringify( userData ) );

    // Retorna dados atualizados do usuário
    return userData;
  }

  // Adiciona baralho aos baralhos do usuário
  user.addDeck = async function ( userName, deck, index = 0 ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( userName && typeof userName == 'string' );
      m.assert( deck.constructor == Object );
      m.assert( Number.isInteger( index ) && index >= 0 );
    }

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`,
        userData = await this.get( userName ),
        { decks } = userData,
        targetDeck = decks.find( userDeck => userDeck.name == deck.name );

    // Para caso tenha sido encontrado um baralho com o nome passado
    if( targetDeck ) {
      // Atualiza propriedades do baralho
      Object.assign( targetDeck, deck );

      // Altera posição do baralho em seu arranjo
      decks.splice( index, 0, decks.splice( decks.indexOf( targetDeck ), 1 ).pop() );
    }

    // Do contrário, adiciona baralho passado ao arranjo de baralhos
    else decks.splice( index, 0, deck );

    // Atualiza conteúdo do arquivo do usuário
    await m.fileSystem.writeFile( userFile, JSON.stringify( userData ) );

    // Retorna nome do usuário
    return userName;
  }

  // Remove baralho dos baralhos do usuário
  user.removeDeck = async function ( userName, deckName ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( [ userName, deckName ].every( value => value && typeof value == 'string' ) );

    // Identificadores
    var { usersDir } = m.uri,
        userFile = usersDir + `/${ userName }.json`,
        userData = await this.get( userName ),
        { decks } = userData,
        targetDeckIndex = decks.findIndex( userDeck => userDeck.name == deckName );

    // Caso tenha sido encontrado um baralho com o nome passado, remove-o do arranjo de baralhos
    if( targetDeckIndex != -1 ) decks.splice( targetDeckIndex, 1 );

    // Atualiza conteúdo do arquivo do usuário
    await m.fileSystem.writeFile( userFile, JSON.stringify( userData ) );

    // Retorna nome do usuário
    return userName;
  }
}
