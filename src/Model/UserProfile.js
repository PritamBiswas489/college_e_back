import { DataTypes } from "sequelize";

export function defineUserProfile(sequelize) {
  return sequelize.define("user_profiles", {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    user_id: { type: DataTypes.UUID, allowNull: false },
    employee_code: { type: DataTypes.STRING, unique: true },
    designation: { type: DataTypes.STRING },
    gender: { type: DataTypes.STRING },
    date_of_birth: { type: DataTypes.DATEONLY },
    address: { type: DataTypes.TEXT },
    profile_picture: { type: DataTypes.TEXT },
    created_at: { type: DataTypes.DATE },
    updated_at: { type: DataTypes.DATE },
  }, { tableName: "user_profiles", timestamps: false });
}
