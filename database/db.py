from sqlalchemy import create_engine, Column, Integer, BigInteger, String, ForeignKey, DateTime, Enum, desc, ForeignKeyConstraint
from sqlalchemy.orm import sessionmaker, declarative_base, relationship, joinedload
from datetime import datetime
from pytz import timezone
from utils.carreras import Carreras
# --- Database Configuration ---
DB_NAME = 'X'
DB_USERNAME = 'X'
DB_PASSWORD = 'X'
DB_HOST = 'X'
DB_PORT = 1
DB_CHARSET = 'X'

DATABASE_URL = f'mysql+pymysql://{DB_USERNAME}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}?charset={DB_CHARSET}'

engine = create_engine(DATABASE_URL, echo=False, future =True)
SessionLocal = sessionmaker(bind=engine)

Base = declarative_base()

# --- Models ---

class Carrera(Base):
    __tablename__ = 'carreras'

    codigo = Column(String(6), primary_key=True)
    nombre = Column(String(200), nullable=False)

    # Relación: una carrera puede tener varios grupos de requisitos
    ramos = relationship("Ramo", secondary="carrera_ramo", viewonly=True)

    relaciones_ramos = relationship("CarreraRamo", back_populates="carrera", cascade="all, delete-orphan")

# Tabla intermedia entre Carrera y Ramo (para que esté en 1NF)
class CarreraRamo(Base):
    __tablename__ = 'carrera_ramo'

    carrera_codigo = Column(String(6), ForeignKey('carreras.codigo'), primary_key=True)
    ramo_codigo = Column(String(6), ForeignKey('ramos.codigo'), primary_key=True)

    semestre = Column(Integer, nullable=False)

    # Relacion: una carrera puede tener varios ramos
    carrera = relationship("Carrera", back_populates="relaciones_ramos")
    # Relacion: un ramo puede tener varias carreras
    ramo = relationship("Ramo", back_populates="relaciones_carreras")

class Ramo(Base):
    __tablename__ = 'ramos'

    codigo = Column(String(6), primary_key=True, nullable=False)
    nombre = Column(String(200), nullable=False)
    creditos = Column(Integer, nullable=False)
    descripcion_url = Column(String(1000), nullable=True) # URL del programa del ramo (PDF)

    # Relación: un ramo puede tener varios grupos de requisitos
    grupos_requisitos = relationship("GrupoRequisito", back_populates="ramo", cascade="all, delete-orphan")

    # Relación: una carrera puede tener varios ramos
    carreras = relationship("Carrera", secondary="carrera_ramo", viewonly=True)

    # Relación intermedia entre Ramo y Carrera
    relaciones_carreras = relationship("CarreraRamo", back_populates="ramo", cascade="all, delete-orphan")

    # Relación: un ramo puede tener varios requisitos
    requisitos = relationship("RamoEnGrupo", back_populates="ramo", cascade="all, delete-orphan")

class GrupoRequisito(Base):
    __tablename__ = 'grupo_requisitos'

    ramo_codigo = Column(String(6), ForeignKey('ramos.codigo'), nullable=False, primary_key=True)  # A qué ramo pertenece este grupo
    grupo = Column(Integer, nullable=False, primary_key=True)  # Ej: grupo 1, grupo 2...
    tipo = Column(Enum('uno', 'todos', 'creditos'), default='uno', nullable=False)  # 'uno' o 'todos', con 'todos' se deben tener todos los ramos del grupo, con 'uno' solo un ramo

    # Relación inversa al ramo que tiene este grupo
    ramo = relationship("Ramo", back_populates="grupos_requisitos")

    # Relación a los ramos en este grupo
    ramos_en_grupo = relationship("RamoEnGrupo", back_populates="grupo", cascade="all, delete-orphan")

class RamoEnGrupo(Base):
    __tablename__ = 'ramos_en_grupo'

    ramo_requisito = Column(String(6), nullable=False, primary_key=True) # El ramo del que es requisito
    grupo_index = Column(Integer, nullable=False, primary_key=True) # El grupo al que pertenece
    ramo_codigo = Column(String(6), ForeignKey('ramos.codigo'), nullable=False) # El requisito es un ramo y tiene un código

    __table_args__ = (
        ForeignKeyConstraint(
            ['ramo_requisito', 'grupo_index'],
            ['grupo_requisitos.ramo_codigo', 'grupo_requisitos.grupo']
        ),
    )

    # Relación con el grupo al que pertenece
    grupo = relationship("GrupoRequisito", back_populates="ramos_en_grupo")

    # Relación al ramo en el que se encuentra (el requisito también es un ramo)
    ramo = relationship("Ramo", foreign_keys=[ramo_codigo])

# --- Database Functions ---

# Get registers from the database

# Obtiene los requisitos de los ramos
def get_requisitos():
    """
    Obtiene todos los requisitos de los ramos desde la base de datos.
    :return: Lista de objetos Ramo con sus grupos de requisitos y ramos en grupo
    """
    session = SessionLocal()
    requisitos = session.query(Ramo)\
        .options(joinedload(Ramo.grupos_requisitos.ramos_en_grupo))\
        .all()
    session.close()
    return requisitos
    
def get_ramos_de_carrera_de_db(codigo_carrera: str) -> list:
    """
    Obtiene los ramos de una carrera específica desde la base de datos.
    :param codigo_carrera: Código de la carrera.
    :return: Lista de ramos con sus detalles y semestre.
    """
    session = SessionLocal()
    resultados = session.query(Ramo, CarreraRamo.semestre)\
        .join(CarreraRamo, Ramo.codigo == CarreraRamo.ramo_codigo)\
        .filter(CarreraRamo.carrera_codigo == codigo_carrera)\
        .order_by(CarreraRamo.semestre, Ramo.codigo)\
        .all()
    resultadosDict = [
        {
            "codigo": ramo[0].codigo,
            "nombre": ramo[0].nombre,
            "creditos": ramo[0].creditos,
            "descripcion_url": ramo[0].descripcion_url,
            "semestre": ramo[1]
        }
        for ramo in resultados
    ]
    return resultadosDict

# Create registers in the database
def create_carrera(codigo, nombre):
    session = SessionLocal()
    carrera = Carrera(codigo=codigo, nombre=nombre)
    carrera_en_DB = session.query(Carrera).filter_by(codigo=codigo).first()
    if not carrera_en_DB:
        session.add(carrera)
        session.commit()
        session.close()

def create_carrera_ramo(ramos, codigo_carrera):
    session = SessionLocal()
    for ramo_dict in ramos:  # ramos es la lista de diccionarios que obtuviste
        codigo_ramo = ramo_dict['codigo']
        nombre = ramo_dict['nombre']
        creditos = ramo_dict['creditos']
        url_programa = ramo_dict['url_programa'] if ramo_dict['url_programa'] else ""
        semestre = int(ramo_dict['semestre']) if ramo_dict['semestre'] else None

        # Verificar si el ramo ya existe
        ramo = session.query(Ramo).filter_by(codigo=codigo_ramo).first()
        if not ramo:
            ramo = Ramo(
                codigo=codigo_ramo,
                nombre=nombre,
                creditos=creditos,
                descripcion_url=url_programa
            )
            session.add(ramo)
            session.commit()  # Para que tenga ID y poder usar en relaciones

        # Crear relación CarreraRamo (semestre es obligatorio en tu modelo)
        relacion = session.query(CarreraRamo).filter_by(
            carrera_codigo=codigo_carrera,
            ramo_codigo=codigo_ramo
        ).first()

        if not relacion:
            relacion = CarreraRamo(
                carrera_codigo=codigo_carrera,
                ramo_codigo=codigo_ramo,
                semestre=semestre
            )
            session.add(relacion)
            session.commit()

    print("Datos insertados con éxito.")
