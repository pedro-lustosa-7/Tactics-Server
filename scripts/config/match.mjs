// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const match = {};

/// Propriedades iniciais
defineProperties: {
  // Contador de partidas
  match.count = 0;

  // Objeto para registrar dados de partidas ativas
  match.actives = {};

  // Inicia configurações para gerenciar partidas
  match.init = async function () {
    // Identificadores
    var { matchesDir } = m.uri,
        matchFiles = await m.fileSystem.readdir( matchesDir );

    // Define valor do contador de partidas como igual ao maior valor no nome de partidas, ou a zero, caso não haja partidas no diretório
    this.count = matchFiles.map( file => Number( file.replace( /\D/g, '' ) ) ).sort( ( a, b ) => b - a )[ 0 ] || 0;

    // Monitora últimas modificações em arquivos de partidas, de modo a remover registro de partidas assumidamente concluídas
    setInterval( match.clearMatchData.bind( match ), 1000 * 60 * 60 );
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
          players: {
            odd: playersData[ this.count % 2 ],
            even: playersData[ ( this.count + 1 ) % 2 ]
          }
        };

    // Cria arquivo da partida
    await m.fileSystem.writeFile( matchFile, JSON.stringify( matchData ) );

    // Adiciona nome da partida no objeto de registro de partidas ativas
    this.actives[ matchName ] = {};

    // Retorna dados da partida
    return matchData;
  }

  // Remove dados de partidas antigas
  match.clearMatchData = async function () {
    // Identificadores
    var { matchesDir } = m.uri;

    // Itera por partidas do registro de partidas ativas
    for( let matchName in this.actives ) {
      // Identificadores
      let matchFileStats = null;

      // Tenta capturar estatísticas de arquivo sobre a partida alvo
      try {
        // Captura das estatísticas
        matchFileStats = await m.fileSystem.stat( `${ matchesDir }/${ matchName }.json` );
      }

      // Para caso arquivo sobre a partida alvo não exista
      catch( error ) {
        // Remove objeto da partida alvo
        delete this.actives[ matchName ];

        // Avança iteração
        continue;
      }

      // Filtra arquivos cuja data de criação ainda esteja abaixo do tempo mínimo para a limpeza do objeto de registro
      if( Date.now() - matchFileStats.birthtimeMs < 1000 * 60 * 60 * 6 ) continue;

      // Remove objeto da partida alvo
      delete this.actives[ matchName ];
    }
  }

  // Adiciona mistura para gerenciamento de arquivos
  Object.assign( match, m.jsonFileManager.call( match, m.uri.matchesDir ) );
}
