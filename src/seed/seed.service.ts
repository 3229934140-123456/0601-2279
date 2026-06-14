import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Department } from '../entities/department.entity';
import { Employee, EmployeeStatus } from '../entities/employee.entity';
import { LeaveBalance, LeaveType } from '../entities/leave-balance.entity';
import { Calendar, CalendarType } from '../entities/calendar.entity';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class SeedService {
  constructor(
    @InjectRepository(Department)
    private readonly departmentRepository: Repository<Department>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(LeaveBalance)
    private readonly leaveBalanceRepository: Repository<LeaveBalance>,
    @InjectRepository(Calendar)
    private readonly calendarRepository: Repository<Calendar>,
  ) {}

  async initialize() {
    const currentYear = new Date().getFullYear();
    await this.initializeDepartments();
    await this.initializeEmployees();
    await this.initializeCalendar(currentYear);
    await this.initializeCalendar(currentYear + 1);
    await this.initializeLeaveBalances(currentYear);
  }

  private async initializeDepartments() {
    const count = await this.departmentRepository.count();
    if (count > 0) return;

    const departments: Partial<Department>[] = [
      { code: 'D001', name: '总经办', description: '总经理办公室' },
      { code: 'D002', name: '人力资源部', description: '人力资源管理部门' },
      { code: 'D003', name: '技术研发部', description: '技术研发中心' },
      { code: 'D004', name: '产品设计部', description: '产品设计与体验' },
      { code: 'D005', name: '市场营销部', description: '市场推广与销售' },
      { code: 'D006', name: '财务部', description: '财务管理部门' },
      { code: 'D007', name: '行政部', description: '行政管理部门' },
    ];

    for (const dept of departments) {
      const entity = this.departmentRepository.create(dept);
      await this.departmentRepository.save(entity);
    }

    const allDepts = await this.departmentRepository.find();
    const techDept = allDepts.find((d) => d.code === 'D003');
    if (techDept) {
      const subDepts: Partial<Department>[] = [
        { code: 'D003-1', name: '前端开发组', description: '前端开发团队', parentDepartment: techDept },
        { code: 'D003-2', name: '后端开发组', description: '后端开发团队', parentDepartment: techDept },
        { code: 'D003-3', name: '测试组', description: '软件测试团队', parentDepartment: techDept },
        { code: 'D003-4', name: '运维组', description: '运维与基础设施', parentDepartment: techDept },
      ];
      for (const sub of subDepts) {
        const entity = this.departmentRepository.create(sub);
        await this.departmentRepository.save(entity);
      }
    }

    console.log('Created departments successfully.');
  }

  private async initializeEmployees() {
    const count = await this.employeeRepository.count();
    if (count > 0) return;

    const departments = await this.departmentRepository.find();
    const getDept = (code: string) => departments.find((d) => d.code === code);

    const employees: Array<{
      employeeNo: string;
      name: string;
      deptCode: string;
      position: string;
      email: string;
      phone: string;
      supervisorNo?: string;
      hireDate: string;
    }> = [
      { employeeNo: 'E0001', name: '张总', deptCode: 'D001', position: '总经理', email: 'ceo@company.com', phone: '13800000001', hireDate: '2018-01-01' },
      { employeeNo: 'E0002', name: '李经理', deptCode: 'D002', position: 'HR经理', email: 'hr@company.com', phone: '13800000002', supervisorNo: 'E0001', hireDate: '2019-03-15' },
      { employeeNo: 'E0003', name: '王技术', deptCode: 'D003', position: '技术总监', email: 'tech@company.com', phone: '13800000003', supervisorNo: 'E0001', hireDate: '2019-05-20' },
      { employeeNo: 'E0004', name: '赵产品', deptCode: 'D004', position: '产品总监', email: 'product@company.com', phone: '13800000004', supervisorNo: 'E0001', hireDate: '2019-06-01' },
      { employeeNo: 'E0005', name: '孙市场', deptCode: 'D005', position: '市场总监', email: 'marketing@company.com', phone: '13800000005', supervisorNo: 'E0001', hireDate: '2019-07-10' },
      { employeeNo: 'E0006', name: '钱财务', deptCode: 'D006', position: '财务总监', email: 'finance@company.com', phone: '13800000006', supervisorNo: 'E0001', hireDate: '2019-08-15' },
      { employeeNo: 'E0007', name: '周行政', deptCode: 'D007', position: '行政主管', email: 'admin@company.com', phone: '13800000007', supervisorNo: 'E0001', hireDate: '2019-09-01' },
      { employeeNo: 'E0008', name: '吴HR', deptCode: 'D002', position: 'HR专员', email: 'wuhang@company.com', phone: '13800000008', supervisorNo: 'E0002', hireDate: '2020-01-15' },
      { employeeNo: 'E0009', name: '郑前端', deptCode: 'D003-1', position: '前端组长', email: 'qianduan@company.com', phone: '13800000009', supervisorNo: 'E0003', hireDate: '2020-02-20' },
      { employeeNo: 'E0010', name: '冯后端', deptCode: 'D003-2', position: '后端组长', email: 'houduan@company.com', phone: '13800000010', supervisorNo: 'E0003', hireDate: '2020-03-01' },
      { employeeNo: 'E0011', name: '陈测试', deptCode: 'D003-3', position: '测试组长', email: 'ceshi@company.com', phone: '13800000011', supervisorNo: 'E0003', hireDate: '2020-03-15' },
      { employeeNo: 'E0012', name: '褚运维', deptCode: 'D003-4', position: '运维工程师', email: 'yunwei@company.com', phone: '13800000012', supervisorNo: 'E0003', hireDate: '2020-04-01' },
      { employeeNo: 'E0013', name: '卫小前', deptCode: 'D003-1', position: '前端开发', email: 'weixiaoqian@company.com', phone: '13800000013', supervisorNo: 'E0009', hireDate: '2021-01-10' },
      { employeeNo: 'E0014', name: '蒋小后', deptCode: 'D003-2', position: '后端开发', email: 'jiangxiaohou@company.com', phone: '13800000014', supervisorNo: 'E0010', hireDate: '2021-02-20' },
      { employeeNo: 'E0015', name: '沈小测', deptCode: 'D003-3', position: '测试工程师', email: 'shenxiaoce@company.com', phone: '13800000015', supervisorNo: 'E0011', hireDate: '2021-03-05' },
      { employeeNo: 'E0016', name: '韩产品', deptCode: 'D004', position: '产品经理', email: 'hanchanpin@company.com', phone: '13800000016', supervisorNo: 'E0004', hireDate: '2020-07-01' },
      { employeeNo: 'E0017', name: '杨设计', deptCode: 'D004', position: 'UI设计师', email: 'yangsheji@company.com', phone: '13800000017', supervisorNo: 'E0004', hireDate: '2020-08-15' },
      { employeeNo: 'E0018', name: '朱销售', deptCode: 'D005', position: '销售经理', email: 'zhuxiaoshou@company.com', phone: '13800000018', supervisorNo: 'E0005', hireDate: '2020-09-20' },
      { employeeNo: 'E0019', name: '秦小财', deptCode: 'D006', position: '会计', email: 'qinxiaocai@company.com', phone: '13800000019', supervisorNo: 'E0006', hireDate: '2020-10-10' },
      { employeeNo: 'E0020', name: '尤小美', deptCode: 'D003-1', position: '前端开发', email: 'youxiaomei@company.com', phone: '13800000020', supervisorNo: 'E0009', hireDate: '2022-03-01' },
    ];

    for (const emp of employees) {
      const dept = getDept(emp.deptCode);
      let supervisor: Employee | null = null;
      if (emp.supervisorNo) {
        supervisor = await this.employeeRepository.findOne({ where: { employeeNo: emp.supervisorNo } });
      }

      const entity = this.employeeRepository.create({
        employeeNo: emp.employeeNo,
        name: emp.name,
        email: emp.email,
        phone: emp.phone,
        department: dept,
        departmentId: dept?.id,
        supervisor: supervisor || undefined,
        supervisorId: supervisor?.id,
        position: emp.position,
        status: EmployeeStatus.ACTIVE,
        hireDate: new Date(emp.hireDate),
      });
      await this.employeeRepository.save(entity);
    }

    console.log('Created employees successfully.');
  }

  private async initializeCalendar(year: number) {
    const count = await this.calendarRepository.count({ where: { year } });
    if (count >= 365) return;

    const calendars: Calendar[] = [];
    const start = new Date(year, 0, 1);
    const end = new Date(year, 11, 31);

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const date = new Date(d);
      const weekday = date.getDay();
      const isWeekend = weekday === 0 || weekday === 6;

      const cal = new Calendar();
      cal.date = date;
      cal.year = year;
      cal.month = date.getMonth() + 1;
      cal.day = date.getDate();
      cal.weekday = weekday;
      cal.isWeekend = isWeekend;
      cal.isHoliday = false;
      cal.isWorkday = !isWeekend;
      cal.type = isWeekend ? CalendarType.WEEKEND : CalendarType.WORKDAY;

      const holidays = this.getHolidaysForYear(year);
      const dateStr = `${year}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
      const holiday = holidays.find((h) => h.date === dateStr);
      if (holiday) {
        cal.type = CalendarType.HOLIDAY;
        cal.name = holiday.name;
        cal.isHoliday = true;
        cal.isWorkday = false;
      }

      const adjustedWorkdays = this.getAdjustedWorkdaysForYear(year);
      const adjusted = adjustedWorkdays.find((a) => a.date === dateStr);
      if (adjusted) {
        cal.type = CalendarType.ADJUSTED_WORKDAY;
        cal.name = adjusted.name;
        cal.isWeekend = false;
        cal.isWorkday = true;
        cal.isHoliday = false;
      }

      calendars.push(cal);
    }

    await this.calendarRepository.save(calendars, { chunk: 100 });
    console.log(`Initialized calendar for year ${year}.`);
  }

  private getHolidaysForYear(year: number): Array<{ date: string; name: string }> {
    const month = (m: number) => m.toString().padStart(2, '0');
    const day = (d: number) => d.toString().padStart(2, '0');
    return [
      { date: `${year}-01-01`, name: '元旦' },
      { date: `${year}-01-28`, name: '春节' },
      { date: `${year}-01-29`, name: '春节' },
      { date: `${year}-01-30`, name: '春节' },
      { date: `${year}-01-31`, name: '春节' },
      { date: `${year}-02-01`, name: '春节' },
      { date: `${year}-02-02`, name: '春节' },
      { date: `${year}-04-04`, name: '清明节' },
      { date: `${year}-05-01`, name: '劳动节' },
      { date: `${year}-06-19`, name: '端午节' },
      { date: `${year}-10-01`, name: '国庆节' },
      { date: `${year}-10-02`, name: '国庆节' },
      { date: `${year}-10-03`, name: '国庆节' },
      { date: `${year}-10-04`, name: '国庆节' },
      { date: `${year}-10-05`, name: '国庆节' },
      { date: `${year}-10-06`, name: '国庆节' },
      { date: `${year}-10-07`, name: '国庆节' },
    ];
  }

  private getAdjustedWorkdaysForYear(year: number): Array<{ date: string; name: string }> {
    return [
      { date: `${year}-02-15`, name: '春节调休' },
      { date: `${year}-02-28`, name: '春节调休' },
      { date: `${year}-09-27`, name: '国庆调休' },
      { date: `${year}-10-10`, name: '国庆调休' },
    ];
  }

  private async initializeLeaveBalances(year: number) {
    const employees = await this.employeeRepository.find();
    const existingBalances = await this.leaveBalanceRepository.find({ where: { year } });
    const existingSet = new Set(existingBalances.map((b) => `${b.employeeId}-${b.leaveType}`));

    const leaveTypes = [
      { type: LeaveType.ANNUAL, getDays: (hireYears: number) => Math.min(5 + Math.floor(hireYears), 15) },
      { type: LeaveType.COMPENSATORY, getDays: () => 5 },
      { type: LeaveType.SICK, getDays: () => 10 },
      { type: LeaveType.PERSONAL, getDays: () => 5 },
      { type: LeaveType.MARRIAGE, getDays: () => 10 },
      { type: LeaveType.BEREAVEMENT, getDays: () => 3 },
    ];

    const balances: LeaveBalance[] = [];

    for (const emp of employees) {
      const hireYears = emp.hireDate
        ? Math.max(0, Math.floor((new Date(year, 11, 31).getTime() - new Date(emp.hireDate).getTime()) / (365 * 24 * 60 * 60 * 1000)))
        : 0;

      for (const { type, getDays } of leaveTypes) {
        const key = `${emp.id}-${type}`;
        if (existingSet.has(key)) continue;

        const totalDays = getDays(hireYears);
        const balance = this.leaveBalanceRepository.create({
          employeeId: emp.id,
          leaveType: type,
          year,
          totalDays,
          usedDays: 0,
          frozenDays: 0,
          expiredDays: 0,
          remainingDays: totalDays,
          grantDate: new Date(year, 0, 1),
          expireDate: new Date(year, 11, 31),
          remark: '系统初始化假额',
        });
        balances.push(balance);
      }
    }

    if (balances.length > 0) {
      await this.leaveBalanceRepository.save(balances, { chunk: 50 });
      console.log(`Initialized leave balances for year ${year}.`);
    }
  }
}
