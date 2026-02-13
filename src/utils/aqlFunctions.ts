export interface AqlFunctionSpec {
  name: string;
  signature: string;
  description: string;
}

export const AQL_FUNCTIONS: AqlFunctionSpec[] = [
  { name: "LENGTH", signature: "LENGTH(value)", description: "Returns length of an array, object, or string." },
  { name: "CONCAT", signature: "CONCAT(value1, value2, ...)", description: "Concatenates strings." },
  { name: "DOCUMENT", signature: "DOCUMENT(collection, key)", description: "Fetches a document by handle or key." },
  { name: "FIRST", signature: "FIRST(array)", description: "Returns the first array element." },
  { name: "LAST", signature: "LAST(array)", description: "Returns the last array element." },
  { name: "PUSH", signature: "PUSH(array, value, unique)", description: "Adds value to array." },
  { name: "DATE_NOW", signature: "DATE_NOW()", description: "Returns current Unix timestamp in milliseconds." },
  { name: "TO_NUMBER", signature: "TO_NUMBER(value)", description: "Converts value to number." },
  { name: "TO_STRING", signature: "TO_STRING(value)", description: "Converts value to string." },
  { name: "SUM", signature: "SUM(array)", description: "Returns sum of numeric values." },
  { name: "AVG", signature: "AVG(array)", description: "Returns average of numeric values." },
  { name: "MIN", signature: "MIN(array)", description: "Returns minimum value." },
  { name: "MAX", signature: "MAX(array)", description: "Returns maximum value." },
  { name: "COUNT", signature: "COUNT(array)", description: "Counts array entries." },
  { name: "HAS", signature: "HAS(document, attribute)", description: "Checks whether a document has an attribute." },
  { name: "ATTRIBUTES", signature: "ATTRIBUTES(document)", description: "Returns document attribute names." },
  { name: "VALUES", signature: "VALUES(document)", description: "Returns document attribute values." }
];

export const AQL_FUNCTION_MAP = new Map<string, AqlFunctionSpec>(AQL_FUNCTIONS.map((fn) => [fn.name, fn]));
