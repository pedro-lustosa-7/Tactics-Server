// Módulos
import * as m from '../../modules.mjs';

// Identificadores

/// Base do módulo
export const jsonFileManager = function ( filesDir, config = {} ) {
  // Identificadores pré-validação
  var { isToManageDecks = false } = config;

  // Validação
  if( m.app.isInDevelopment ) {
    m.assert( filesDir && typeof filesDir == 'string' );
    m.assert( typeof isToManageDecks == 'boolean' );
  }

  // Identificadores pós-validação
  var manager = this,
      properties = {};

  // Retorna dados do arquivo passado
  properties.getFromJson = async function ( fileName ) {
    // Validação
    if( m.app.isInDevelopment ) m.assert( fileName && typeof fileName == 'string' );

    // Identificadores
    var filePath = filesDir + `/${ fileName }.json`,
        fileData = await m.fileSystem.readFile( filePath, 'utf8' );

    // Retorna dados do arquivo em um objeto literal
    return JSON.parse( fileData );
  }

  // Adiciona novos dados ao arquivo passado
  properties.setOnJson = async function ( fileName, dataObject ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( fileName && typeof fileName == 'string' );
      m.assert( dataObject?.constructor == Object );
    }

    // Identificadores
    var filePath = filesDir + `/${ fileName }.json`,
        fileData = await manager.getFromJson( fileName );

    // Atribui propriedades passadas a dados do arquivo
    Object.oSetProperties( fileData, dataObject );

    // Inseri no arquivo seus dados atualizados
    await m.fileSystem.writeFile( filePath, JSON.stringify( fileData ) );

    // Retorna dados atualizados do arquivo
    return fileData;
  }

  // Para caso se deseje suporte para gerenciar baralhos
  if( isToManageDecks ) {
    // Adiciona baralho aos baralhos do arquivo
    properties.addJsonDeck = async function ( fileName, deck, index = 0 ) {
      // Validação
      if( m.app.isInDevelopment ) {
        m.assert( fileName && typeof fileName == 'string' );
        m.assert( deck.constructor == Object );
        m.assert( Number.isInteger( index ) && index >= 0 );
      }

      // Identificadores
      var filePath = filesDir + `/${ fileName }.json`,
          fileData = await manager.getFromJson( fileName ),
          { decks } = fileData,
          targetDeck = decks.find( fileDeck => fileDeck.name == deck.name );

      // Para caso tenha sido encontrado um baralho com o nome passado
      if( targetDeck ) {
        // Atualiza propriedades do baralho
        Object.assign( targetDeck, deck );

        // Altera posição do baralho em seu arranjo
        decks.splice( index, 0, decks.splice( decks.indexOf( targetDeck ), 1 ).pop() );
      }

      // Do contrário, adiciona baralho passado ao arranjo de baralhos
      else decks.splice( index, 0, deck );

      // Atualiza conteúdo do arquivo
      await m.fileSystem.writeFile( filePath, JSON.stringify( fileData ) );

      // Retorna nome do arquivo
      return fileName;
    }

    // Remove baralho dos baralhos do arquivo
    properties.removeJsonDeck = async function( fileName, deckName ) {
      // Validação
      if( m.app.isInDevelopment ) m.assert( [ fileName, deckName ].every( value => value && typeof value == 'string' ) );

      // Identificadores
      var filePath = filesDir + `/${ fileName }.json`,
          fileData = await manager.getFromJson( fileName ),
          { decks } = fileData,
          targetDeckIndex = decks.findIndex( fileDeck => fileDeck.name == deckName );

      // Caso tenha sido encontrado um baralho com o nome passado, remove-o do arranjo de baralhos
      if( targetDeckIndex != -1 ) decks.splice( targetDeckIndex, 1 );

      // Atualiza conteúdo do arquivo
      await m.fileSystem.writeFile( filePath, JSON.stringify( fileData ) );

      // Retorna nome do arquivo
      return fileName;
    }
  }

  // Retorna propriedades a serem atribuídas
  return properties;
}
