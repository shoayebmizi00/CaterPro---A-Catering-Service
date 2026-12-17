import { ObjectId } from "mongodb";

const OBJECT_ID_HEX = /^[a-f\d]{24}$/i;

export function toBetterAuthMongoId(id) {
  return OBJECT_ID_HEX.test(id) ? new ObjectId(id) : id;
}
