// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const match = {};

/// Propriedades iniciais
defineProperties: {
  // Contador de partidas
  match.count = 0;

  // Inicia configurações para gerenciar partidas
  match.init = async function () {
    // Identificadores
    var { matchesDir } = m.uri,
        matchFiles = await m.fileSystem.readdir( matchesDir );

    // Define valor do contador de partidas como igual ao maior valor no nome de partidas, ou a zero, caso não haja partidas no diretório
    this.count = matchFiles.map( file => Number( file.replace( /\D/g, '' ) ) ).sort( ( a, b ) => b - a )[ 0 ] || 0;
  }

  // Gera nova partida
  match.create = async function ( playersData ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( Array.isArray( playersData ) && playersData.length == 2 );
      m.assert( playersData.every( playerData => playerData.constructor == Object ) );
      m.assert( playersData.every( playerData => [ 'name', 'ranking' ].every( key => playerData[ key ] ) ) );
    }

    // Identificadores
    var matchName = `match-${ ++this.count }`,
        { matchesDir } = m.uri,
        matchFile = matchesDir + `/${ matchName }.json`,
        matchData = {
          name: matchName,
          created: ( new Date() ).toISOString(),
          players: playersData.map( playerData => Object.fromEntries( [ 'name', 'ranking' ].map( key => [ key, playerData[ key ] ] ) ) ),
          stats: {
            isFinished: false,
            winner: ''
          }
        };

    // Cria arquivo da partida
    await m.fileSystem.writeFile( matchFile, JSON.stringify( matchData ) );

    // Retorna nome da partida
    return matchName;
  }

  // Adiciona mistura para gerenciamento de arquivos
  Object.assign( match, m.jsonFileManager.call( match, m.uri.matchesDir ) );
}
