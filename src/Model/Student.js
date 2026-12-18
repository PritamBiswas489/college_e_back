import { DataTypes } from "sequelize";
export function defineStudent(sequelize) {
  return sequelize.define("students", {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    admission_number: { type: DataTypes.STRING, allowNull: false, unique: true },
    full_name: { type: DataTypes.STRING, allowNull: false },
    date_of_birth: { type: DataTypes.DATEONLY },
    gender: { type: DataTypes.STRING },
    guardian_name: { type: DataTypes.STRING },
    guardian_mobile: { type: DataTypes.STRING },
    address: { type: DataTypes.TEXT },
    active: { type: DataTypes.BOOLEAN, defaultValue: true },
    created_at: { type: DataTypes.DATE },
    updated_at: { type: DataTypes.DATE },
  }, { tableName: "students", timestamps: false });
}
