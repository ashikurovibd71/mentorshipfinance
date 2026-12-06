import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

export type EmployeeRoleType = "teacher" | "staff";
export type EmployeeStatus = "active" | "inactive";

@Entity({ name: "employees" })
export class Employee {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index("idx_employees_code", { unique: true })
  @Column({ name: "employee_code", type: "varchar", length: 40, unique: true })
  employeeCode: string;

  @Index("idx_employees_name")
  @Column({ type: "varchar", length: 150 })
  name: string;

  @Index("idx_employees_role_type")
  @Column({ name: "role_type", type: "varchar", length: 20, default: "teacher" })
  roleType: EmployeeRoleType;

  @Column({ type: "varchar", length: 120 })
  designation: string;

  @Column({ type: "varchar", length: 120, nullable: true })
  department: string | null;

  @Column({ type: "varchar", length: 180, nullable: true })
  email: string | null;

  @Column({ type: "varchar", length: 40, nullable: true })
  phone: string | null;

  @Column({ type: "text", nullable: true })
  address: string | null;

  @Column({
    name: "monthly_salary",
    type: "numeric",
    precision: 14,
    scale: 2,
    default: "0.00",
  })
  monthlySalary: string;

  @Column({ name: "joining_date", type: "date", nullable: true })
  joiningDate: string | null;

  @Column({ type: "varchar", length: 20, default: "active" })
  status: EmployeeStatus;

  @Column({ type: "text", nullable: true })
  notes: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
