// Módulos
import * as m from '../modules.mjs';

// Identificadores

/// Base do módulo
export const ranking = {};

/// Propriedades iniciais
defineProperties: {
  // Configurações padrão para a classificação Glicko de jogadores
  ranking.defaultSettings = {
    tau: 0.5,
    rating: 1500,
    rd: 200,
    vol: 0.06
  };

  // Objeto para a classificação Glicko
  ranking.glicko = new m.Glicko2( ranking.defaultSettings );

  // Objeto para registrar jogadores
  ranking.players = {};

  // Inicia configurações para gerenciar classificações de jogadores
  ranking.init = async function () {
    // Identificadores
    var { usersDir } = m.uri,
        gameUsers = await m.fileSystem.readdir( usersDir );

    // Itera por arquivos de usuário
    for( let userFile of gameUsers ) {
      // Identificadores
      let userData = JSON.parse( await m.fileSystem.readFile( `${ usersDir }/${ userFile }`, 'utf8' ) ),
          { name: userName, ranking: userRanking } = userData;

      // Gera jogador atinente ao usuário
      this.players[ userName ] = this.glicko.makePlayer( userRanking.rating, userRanking.rd, userRanking.vol );
    }
  }

  // Cria jogador passado
  ranking.addPlayer = function ( userName, userRanking ) {
    // Validação
    if( m.app.isInDevelopment ) {
      m.assert( userName && typeof userName == 'string' );
      m.assert( userRanking.constructor == Object );
      m.assert( [ 'rating', 'rd', 'vol' ].every( key => typeof userRanking[ key ] == 'number' && userRanking[ key ] >= 0 ) );
      m.assert( !( userName in this.players ) );
    }

    // Cria jogador alvo
    this.players[ userName ] = this.glicko.makePlayer( userRanking.rating, userRanking.rd, userRanking.vol );
  }
}
