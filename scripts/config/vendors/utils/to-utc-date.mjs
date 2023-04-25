// Adição de método 'oToUTCDate' a 'Date.prototype'
Object.defineProperty( Date.prototype, 'oToUTCDate', {
  // Converte data sob uma formatação brasileira, mas com valores em UTC
  value: function ( isToAddTime = false, isToAddSeconds = false ) {
    // Identificadores
    var dateString = '';

    // Definição do dia
    dateString += this.getUTCDate().toString().padStart( 2, '0' ) + '/';

    // Definição do mês
    dateString += ( this.getUTCMonth() + 1 ).toString().padStart( 2, '0' ) + '/';

    // Definição do ano
    dateString += this.getUTCFullYear();

    // Caso tempo não deva ser adicionado, retorna data formatada
    if( !isToAddTime ) return dateString;

    // Definição da hora e minuto
    dateString += ` ${ this.getUTCHours().toString().padStart( 2, '0' ) }:${ this.getUTCMinutes().toString().padStart( 2, '0' ) }`;

    // Adição dos segundos, se aplicável
    if( isToAddSeconds ) dateString += ':' + this.getUTCSeconds().toString().padStart( 2, '0' );

    // Retorna data formatada
    return dateString;
  }
} );
