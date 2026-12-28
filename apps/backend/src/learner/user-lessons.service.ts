import {
  lessonContentSchema,
  MAX_USER_LESSONS,
  type UserLesson,
} from '@open-lang/shared';
import {
  BadGatewayException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { messageOf } from '../message-of.js';
import { LESSON_WRITER, type LessonWriter } from './lesson-writer.js';

/** How many forgotten items the writer is told of. */
const WEAK_ITEMS = 8;

const PREFIX = 'mine-';

/** The lessons written for each User. */
@Injectable()
export class UserLessonsService {
  private readonly logger = new Logger(UserLessonsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(LESSON_WRITER) private readonly writer: LessonWriter,
  ) {}

  /** The User's lessons, newest first. */
  async listFor(userId: string): Promise<UserLesson[]> {
    const stored = await this.prisma.userLesson.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return stored.map(({ id, content }) => ({
      id: `${PREFIX}${id}`,
      ...lessonContentSchema.parse(content),
    }));
  }

  /** The User's lesson with this id; `404` when they have none. */
  async find(userId: string, lessonId: string): Promise<UserLesson> {
    const stored = await this.prisma.userLesson.findFirst({
      where: { userId, id: lessonId.slice(PREFIX.length) },
    });
    if (stored === null)
      throw new NotFoundException('There is no such lesson.');
    return { id: lessonId, ...lessonContentSchema.parse(stored.content) };
  }

  /**
   * Has the model write a lesson and keeps it. `409` once the User keeps as
   * many as allowed, `502` when the model gives nothing usable.
   */
  async write(userId: string, goal: string): Promise<UserLesson> {
    const count = await this.prisma.userLesson.count({ where: { userId } });
    if (count >= MAX_USER_LESSONS) {
      throw new ConflictException('You keep as many lessons as you can.');
    }
    const weak = await this.prisma.learnerItem.findMany({
      where: { userId },
      orderBy: [{ lapses: 'desc' }, { dueAt: 'asc' }, { id: 'asc' }],
      take: WEAK_ITEMS,
      select: { english: true, meaning: true },
    });
    const content = await this.writer
      .write({ goal, weak })
      .catch((error: unknown) => {
        this.logger.warn(`Could not write a lesson: ${messageOf(error)}`);
        throw new BadGatewayException('The lesson could not be written.');
      });
    const { id } = await this.prisma.userLesson.create({
      data: { userId, content },
    });
    return { id: `${PREFIX}${id}`, ...content };
  }

  /** Deletes the User's lesson; `404` when they have none with this id. */
  async remove(userId: string, lessonId: string): Promise<void> {
    const { count } = await this.prisma.userLesson.deleteMany({
      where: { userId, id: lessonId.slice(PREFIX.length) },
    });
    if (count === 0) throw new NotFoundException('There is no such lesson.');
  }
}
