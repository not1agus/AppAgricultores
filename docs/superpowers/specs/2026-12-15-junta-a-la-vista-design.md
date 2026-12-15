# Lo de la Junta a la vista — diseño (cambio pequeño)

**Por qué:** un agricultor que probó la app se perdió entre finca, parcela, recinto y explotación. Además, lo importante de la Junta estaba escondido en «Editar finca» y en «Editar parcela», y la gestión integrada de plagas aparecía dentro de la explotación sin explicar qué es.

**Lo decidido con el usuario (15/12):** no se cambia cómo se organizan los datos (finca → parcelas; la explotación de la Junta enlazada a la finca). Solo se hace más intuitivo y se pone a la vista.

**Objetivos**
1. La tarjeta «Cuaderno de la Junta» del detalle de la finca reúne todo lo de la Junta:
   - **finca enlazada:** estado de los envíos y botones «Enviar a la Junta» y «Traer recintos»; además, los accesos «Datos de tu explotación» y «Prevención de plagas del año», con una línea que la explica;
   - **finca sin enlazar:** «Conecta esta finca con la Junta». Si el usuario ya tiene explotaciones, las elige ahí mismo; si no, «Crear la explotación».
2. Pantalla de la explotación más sencilla: a la vista, el nombre, el NIF y el código REA, cada uno con su explicación. El código SIEX, la comunidad autónoma y «real o pruebas» van en «Opciones avanzadas», plegado.
3. La gestión integrada de plagas pasa a su propia pantalla («Prevención de plagas del año»), con una explicación sencilla.
4. En la app, «DGC» pasa a llamarse **«recinto de la Junta»**. El código se sigue mostrando, porque es el que el agricultor ve en SGA CEX y REAFA.

**No objetivos:** cambiar el modelo de datos, la guía inicial o el flujo de alta; agrupar recintos en fincas automáticamente.

**Antiobjetivo:** quitar los accesos de «Editar finca» y «Editar parcela». Se quedan para quien ya los usa.

**Enfoques considerados:**
- traer la explotación lo primero y crear las fincas solas;
- agrupar los recintos en un mapa;
- o mantener la estructura y ponerla a la vista.

El usuario eligió **mantener la estructura**: es lo que menos cambia y resuelve la queja de «está escondido».

**Lo que se deja al constructor:** el orden exacto de los botones dentro de la tarjeta, y los textos de ayuda, siempre que sean frases cortas sin jerga.
