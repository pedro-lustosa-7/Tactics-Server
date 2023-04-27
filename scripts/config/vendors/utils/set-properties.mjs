// Adição de método 'oSetProperties' a 'Object'
Object.defineProperty( Object, 'oSetProperties', {
  // Adiciona uma ou mais propriedades a um objeto
  value: function ( targetObject, dataObject ) {
    // Itera por propriedades do objeto passado
    for( let property in dataObject ) {
      // Identificadores
      let value = dataObject[ property ],
          propertyPath = property.split( '.' ),
          firstProperties = propertyPath.slice( 0, -1 ),
          lastProperty = propertyPath.slice( -1 ).pop(),
          outerObject = firstProperties.reduce( function ( accumulator, current ) {
            // Caso propriedade atual não exista no acumulador, cria-a
            accumulator[ current ] ??= {};

            // Atualiza valor do acumulador para o da propriedade atual
            return accumulator[ current ];
          }, targetObject );

      // Atribui valor à propriedade alvo
      outerObject[ lastProperty ] = value;
    }
  }
} );
